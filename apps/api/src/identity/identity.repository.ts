import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AdminEntity } from './entities/admin.entity';
import { StudentEntity } from './entities/student.entity';
import { TeacherEntity } from './entities/teacher.entity';
import { StructuredLogger } from '../observability/structured-logger.service';

export type IdentityType = 'admin' | 'teacher' | 'student';
export interface IdentityMatch { type: IdentityType; id: string; active: boolean; }
export interface CredentialIdentity extends IdentityMatch { passwordHash: string; }

type LookupEntity = AdminEntity | TeacherEntity | StudentEntity;
type IdentityRepositoryPort<T extends LookupEntity> = Pick<Repository<T>, 'createQueryBuilder'>;

/**
 * Read-only identity lookup used by future auth work. It deliberately does not
 * map Laravel's `users` table and returns no password or personal data.
 */
@Injectable()
export class IdentityRepository {
  constructor(
    @InjectRepository(AdminEntity) private readonly admins: IdentityRepositoryPort<AdminEntity>,
    @InjectRepository(TeacherEntity) private readonly teachers: IdentityRepositoryPort<TeacherEntity>,
    @InjectRepository(StudentEntity) private readonly students: IdentityRepositoryPort<StudentEntity>,
    private readonly logger: StructuredLogger,
  ) {}

  async findActiveByCodeOrUsername(identifier: string): Promise<IdentityMatch | undefined> {
    const candidates = await Promise.all([
      this.findCandidates('admin', this.admins, identifier, false),
      this.findCandidates('teacher', this.teachers, identifier, false),
      this.findCandidates('student', this.students, identifier, false),
    ]);
    return this.selectActiveCandidate(candidates);
  }

  /** Password hashes are selected only for the auth service and never logged or returned by HTTP DTOs. */
  async findCredentialByCodeOrUsername(identifier: string): Promise<CredentialIdentity | undefined> {
    const candidates = await Promise.all([
      this.findCandidates('admin', this.admins, identifier, true),
      this.findCandidates('teacher', this.teachers, identifier, true),
      this.findCandidates('student', this.students, identifier, true),
    ]);
    return this.selectActiveCandidate(candidates) as CredentialIdentity | undefined;
  }

  async findActiveCredentialByCompositeId(type: IdentityType, id: string): Promise<CredentialIdentity | undefined> {
    const repository = this.repositoryFor(type);
    const row = await repository.createQueryBuilder('identity')
      .withDeleted()
      .select(['identity.id', 'identity.active', 'identity.deleted_at'])
      .addSelect('identity.password')
      .where('identity.id = :id AND identity.active = :active AND identity.deleted_at IS NULL', { id, active: 1 })
      .limit(1)
      .getOne();
    if (!row) return undefined;
    return { type, id: String(row.id), active: this.isActive(row.active), passwordHash: row.password };
  }

  async isActiveByCompositeId(type: IdentityType, id: string): Promise<boolean> {
    const repository = this.repositoryFor(type);
    const row = await repository.createQueryBuilder('identity')
      .withDeleted()
      .select(['identity.id'])
      .where('identity.id = :id AND identity.active = :active AND identity.deleted_at IS NULL', { id, active: 1 })
      .limit(1)
      .getOne();
    return row !== undefined && row !== null;
  }

  private selectActiveCandidate<T extends IdentityMatch>(candidates: T[][]): T | undefined {
    const ambiguous = candidates.find((matches) => matches.length > 1);
    if (ambiguous) {
      this.logger.warn({ event: 'identity_table_ambiguity', type: ambiguous[0].type, count: ambiguous.length }, IdentityRepository.name);
      return undefined;
    }

    const matched = candidates.flat();
    const types = [...new Set(matched.map((candidate) => candidate.type))];
    if (types.length > 1) {
      this.logger.warn({ event: 'identity_cross_table_collision', types, count: matched.length }, IdentityRepository.name);
    }

    // Legacy guard precedence is intentional: an inactive earlier match never falls through.
    const selected = matched.sort((left, right) => this.priority(left.type) - this.priority(right.type))[0];
    return selected?.active ? selected : undefined;
  }

  private async findCandidates<T extends LookupEntity>(type: IdentityType, repository: IdentityRepositoryPort<T>, identifier: string, includePassword: boolean): Promise<Array<IdentityMatch | CredentialIdentity>> {
    const query = repository.createQueryBuilder('identity')
      .select(['identity.id', 'identity.active'])
      .where('(identity.code COLLATE utf8mb4_unicode_ci = :identifier OR identity.user_name COLLATE utf8mb4_unicode_ci = :identifier)', { identifier });
    if (includePassword) query.addSelect('identity.password');
    const rows = await query.limit(2).getMany();
    return rows.map((row) => {
      const candidate: IdentityMatch = { type, id: String(row.id), active: this.isActive(row.active) };
      return includePassword ? { ...candidate, passwordHash: row.password } : candidate;
    });
  }

  private isActive(value: unknown): boolean { return value === true || value === 1 || value === '1'; }
  private repositoryFor(type: IdentityType): IdentityRepositoryPort<LookupEntity> {
    return ({ admin: this.admins, teacher: this.teachers, student: this.students })[type] as IdentityRepositoryPort<LookupEntity>;
  }

  private priority(type: IdentityType): number { return ({ admin: 0, teacher: 1, student: 2 })[type]; }
}
