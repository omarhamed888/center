import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AdminEntity } from './entities/admin.entity';
import { StudentEntity } from './entities/student.entity';
import { TeacherEntity } from './entities/teacher.entity';
import { StructuredLogger } from '../observability/structured-logger.service';

export type IdentityType = 'admin' | 'teacher' | 'student';
export interface IdentityMatch { type: IdentityType; id: string; active: boolean; }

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
      this.findCandidates('admin', this.admins, identifier),
      this.findCandidates('teacher', this.teachers, identifier),
      this.findCandidates('student', this.students, identifier),
    ]);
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

  private async findCandidates<T extends LookupEntity>(type: IdentityType, repository: IdentityRepositoryPort<T>, identifier: string): Promise<IdentityMatch[]> {
    const rows = await repository.createQueryBuilder('identity')
      .select(['identity.id', 'identity.active'])
      .where('(identity.code COLLATE utf8mb4_unicode_ci = :identifier OR identity.user_name COLLATE utf8mb4_unicode_ci = :identifier)', { identifier })
      .limit(2)
      .getMany();
    return rows.map((row) => {
      const active = row.active as unknown;
      return { type, id: String(row.id), active: active === true || active === 1 || active === '1' };
    });
  }

  private priority(type: IdentityType): number { return ({ admin: 0, teacher: 1, student: 2 })[type]; }
}
