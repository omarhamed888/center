import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcryptjs';
import { randomBytes } from 'crypto';
import { DataSource, Repository } from 'typeorm';
import type { AuthenticatedSession } from '../../auth/auth.service';
import { AdminEntity } from '../../identity/entities/admin.entity';
import { ModelHasRoleEntity } from '../../identity/entities/model-has-role.entity';
import { RoleEntity } from '../../identity/entities/role.entity';
import { StudentEntity } from '../../identity/entities/student.entity';
import { TeacherEntity } from '../../identity/entities/teacher.entity';
import type { CreateTeacherDto, UpdateTeacherDto } from './dto/teacher.dto';
import { resolveCrudListPage, type CrudListPageInput } from '../../common/pagination/crud-list-pagination';

const TEACHER_MODEL_TYPE = 'App\\Models\\Teacher';
const DEFAULT_PASSWORD = '123456789';
const BCRYPT_ROUNDS = 12;

/** Persist Laravel-compatible `$2y$` bcrypt hashes (bcryptjs emits `$2a$`/`$2b$`). */
export async function hashLaravelPassword(password: string): Promise<string> {
  const hash = await bcrypt.hash(password, BCRYPT_ROUNDS);
  if (hash.startsWith('$2a$') || hash.startsWith('$2b$')) return `$2y$${hash.slice(4)}`;
  return hash;
}

@Injectable()
export class TeachersService {
  constructor(
    private readonly source: DataSource,
    @InjectRepository(TeacherEntity) private readonly teachers: Repository<TeacherEntity>,
    @InjectRepository(AdminEntity) private readonly admins: Repository<AdminEntity>,
    @InjectRepository(StudentEntity) private readonly students: Repository<StudentEntity>,
    @InjectRepository(RoleEntity) private readonly roles: Repository<RoleEntity>,
    @InjectRepository(ModelHasRoleEntity) private readonly modelHasRoles: Repository<ModelHasRoleEntity>,
  ) {}

  async list(query: CrudListPageInput = {}) {
    try {
      const page = resolveCrudListPage(query);
      const rows = await this.teachers.createQueryBuilder('teacher')
        .orderBy('teacher.name', 'ASC')
        .skip(page.skip)
        .take(page.take)
        .getMany();
      const roleByTeacher = await this.loadRoles(rows.map((row) => String(row.id)));
      return rows.map((row) => this.mapList(row, roleByTeacher.get(String(row.id)) ?? null));
    } catch {
      throw new ServiceUnavailableException('Teachers service unavailable.');
    }
  }

  async listRoleOptions() {
    try {
      const roles = await this.roles.find({
        where: { guardName: 'teacher' },
        order: { name: 'ASC' },
      });
      return roles.map((role) => ({ value: role.name, label: role.name }));
    } catch {
      throw new ServiceUnavailableException('Teacher roles service unavailable.');
    }
  }

  async show(id: string) {
    try {
      const teacher = await this.teachers.findOne({ where: { id } });
      if (!teacher) throw new NotFoundException('Not found.');
      const roleByTeacher = await this.loadRoles([id]);
      return this.mapDetail(teacher, roleByTeacher.get(id) ?? null);
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      throw new ServiceUnavailableException('Teachers service unavailable.');
    }
  }

  async create(body: CreateTeacherDto) {
    this.assertPasswordConfirmation(body.password, body.password_confirmation);
    try {
      await this.assertUniqueness(body);
      const role = await this.resolveTeacherRole(body.role);
      const passwordHash = await hashLaravelPassword(
        body.password && body.password.length > 0 ? body.password : DEFAULT_PASSWORD,
      );
      const code = await this.allocateCode();
      const salary = body.salary === null || body.salary === undefined || Number.isNaN(body.salary)
        ? '0.00'
        : Number(body.salary).toFixed(2);
      return await this.source.transaction(async (manager) => {
        const saved = await manager.save(TeacherEntity, {
          name: body.name.trim(),
          code,
          userName: body.user_name.trim(),
          email: this.nullableString(body.email),
          phone: body.phone,
          whatsapp: body.whatsapp,
          nationalId: this.nullableString(body.national_id),
          address: this.nullableString(body.address),
          notes: this.nullableString(body.notes),
          password: passwordHash,
          image: this.nullableString(body.image),
          employmentType: body.employment_type,
          salary,
          active: true,
          createdAt: new Date(),
          updatedAt: new Date(),
        });
        await manager.save(ModelHasRoleEntity, {
          roleId: role.id,
          modelId: String(saved.id),
          modelType: TEACHER_MODEL_TYPE,
        });
        return this.mapDetail(saved, { id: role.id, name: role.name });
      });
    } catch (error) {
      if (
        error instanceof ConflictException
        || error instanceof BadRequestException
        || error instanceof NotFoundException
      ) {
        throw error;
      }
      throw new ServiceUnavailableException('Teachers service unavailable.');
    }
  }

  async update(id: string, body: UpdateTeacherDto) {
    this.assertPasswordConfirmation(body.password, body.password_confirmation);
    try {
      const teacher = await this.teachers.createQueryBuilder('teacher')
        .addSelect('teacher.password')
        .where('teacher.id = :id', { id })
        .getOne();
      if (!teacher) throw new NotFoundException('Not found.');
      await this.assertUniqueness(body, id);
      const role = await this.resolveTeacherRole(body.role);
      const salary = body.salary === null || body.salary === undefined || Number.isNaN(Number(body.salary))
        ? '0.00'
        : Number(body.salary).toFixed(2);
      const passwordHash = body.password && body.password.length > 0
        ? await hashLaravelPassword(body.password)
        : teacher.password;
      teacher.name = body.name.trim();
      teacher.userName = body.user_name.trim();
      teacher.email = this.nullableString(body.email);
      teacher.phone = body.phone;
      teacher.whatsapp = body.whatsapp;
      teacher.nationalId = this.nullableString(body.national_id);
      teacher.address = this.nullableString(body.address);
      teacher.notes = this.nullableString(body.notes);
      teacher.password = passwordHash;
      if (body.image !== undefined && body.image !== null && body.image !== '') {
        teacher.image = body.image;
      }
      teacher.employmentType = body.employment_type;
      teacher.salary = salary;
      teacher.updatedAt = new Date();
      await this.source.transaction(async (manager) => {
        await manager.save(teacher);
        await manager.delete(ModelHasRoleEntity, { modelId: id, modelType: TEACHER_MODEL_TYPE });
        await manager.save(ModelHasRoleEntity, {
          roleId: role.id,
          modelId: id,
          modelType: TEACHER_MODEL_TYPE,
        });
      });
      return this.mapDetail(teacher, { id: role.id, name: role.name });
    } catch (error) {
      if (
        error instanceof ConflictException
        || error instanceof BadRequestException
        || error instanceof NotFoundException
      ) {
        throw error;
      }
      throw new ServiceUnavailableException('Teachers service unavailable.');
    }
  }

  async remove(id: string, session?: AuthenticatedSession) {
    try {
      if (session?.principalType === 'teacher' && session.principalId === id) {
        throw new ConflictException('You cannot delete your own account.');
      }
      const teacher = await this.teachers.findOne({ where: { id } });
      if (!teacher) throw new NotFoundException('Not found.');
      await this.source.transaction(async (manager) => {
        await manager.delete(ModelHasRoleEntity, { modelId: id, modelType: TEACHER_MODEL_TYPE });
        await manager.softRemove(teacher);
      });
    } catch (error) {
      if (error instanceof NotFoundException || error instanceof ConflictException) throw error;
      throw new ServiceUnavailableException('Teachers service unavailable.');
    }
  }

  async changeActive(id: string, value: string, session?: AuthenticatedSession) {
    try {
      if (session?.principalType === 'teacher' && session.principalId === id) {
        return { type: 'error' as const, text: 'You cannot deactivate your own account.' };
      }
      const teacher = await this.teachers.findOne({ where: { id } });
      if (!teacher) {
        return { type: 'error' as const, text: 'Something went wrong during the process.' };
      }
      teacher.active = value === 'true';
      teacher.updatedAt = new Date();
      await this.teachers.save(teacher);
      return {
        type: 'success' as const,
        text: value === 'true' ? 'Record activated successfully.' : 'Record deactivated successfully.',
      };
    } catch {
      return { type: 'error' as const, text: 'Something went wrong.' };
    }
  }

  private assertPasswordConfirmation(password?: string | null, confirmation?: string | null) {
    if (password === null || password === undefined || password === '') return;
    if (password !== confirmation) {
      throw new BadRequestException('password confirmation does not match.');
    }
  }

  private nullableString(value?: string | null): string | null {
    if (value === null || value === undefined) return null;
    const trimmed = String(value).trim();
    return trimmed.length === 0 ? null : trimmed;
  }

  private async allocateCode(): Promise<string> {
    for (let attempt = 0; attempt < 8; attempt += 1) {
      const code = `TCH${Date.now().toString(36).toUpperCase()}${randomBytes(2).toString('hex').toUpperCase()}`;
      const existing = await this.teachers.createQueryBuilder('teacher')
        .withDeleted()
        .where('teacher.code = :code', { code })
        .getOne();
      if (!existing) return code;
    }
    throw new ServiceUnavailableException('Teachers service unavailable.');
  }

  private async resolveTeacherRole(roleName: string): Promise<RoleEntity> {
    const role = await this.roles.findOne({
      where: { name: roleName.trim(), guardName: 'teacher' },
    });
    if (!role) throw new BadRequestException('role is invalid.');
    return role;
  }

  private async assertUniqueness(
    body: Pick<CreateTeacherDto, 'user_name' | 'phone' | 'whatsapp' | 'national_id' | 'email'>,
    ignoreId?: string,
  ) {
    const userName = body.user_name.trim();
    const teacherUser = this.teachers.createQueryBuilder('teacher').withDeleted().where('teacher.user_name = :userName', { userName });
    if (ignoreId) teacherUser.andWhere('teacher.id <> :ignoreId', { ignoreId });
    if (await teacherUser.getOne()) throw new ConflictException('user_name already exists.');
    if (await this.admins.createQueryBuilder('admin').withDeleted().where('admin.user_name = :userName', { userName }).getOne()) {
      throw new ConflictException('user_name already exists.');
    }
    if (await this.students.createQueryBuilder('student').withDeleted().where('student.user_name = :userName', { userName }).getOne()) {
      throw new ConflictException('user_name already exists.');
    }

    const phoneClash = this.teachers.createQueryBuilder('teacher').withDeleted().where('teacher.phone = :phone', { phone: body.phone });
    if (ignoreId) phoneClash.andWhere('teacher.id <> :ignoreId', { ignoreId });
    if (await phoneClash.getOne()) throw new ConflictException('phone already exists.');
    if (await this.admins.createQueryBuilder('admin').withDeleted().where('admin.phone = :phone', { phone: body.phone }).getOne()) {
      throw new ConflictException('phone already exists.');
    }
    const studentPhone = await this.students.createQueryBuilder('student').withDeleted()
      .where('student.phone = :phone OR student.whatsapp = :phone', { phone: body.phone })
      .getOne();
    if (studentPhone) throw new ConflictException('phone already exists.');
    const teacherWhatsappAsPhone = this.teachers.createQueryBuilder('teacher').withDeleted()
      .where('teacher.whatsapp = :phone', { phone: body.phone });
    if (ignoreId) teacherWhatsappAsPhone.andWhere('teacher.id <> :ignoreId', { ignoreId });
    if (await teacherWhatsappAsPhone.getOne()) throw new ConflictException('phone already exists.');

    const whatsappClash = this.teachers.createQueryBuilder('teacher').withDeleted()
      .where('teacher.whatsapp = :whatsapp', { whatsapp: body.whatsapp });
    if (ignoreId) whatsappClash.andWhere('teacher.id <> :ignoreId', { ignoreId });
    if (await whatsappClash.getOne()) throw new ConflictException('whatsapp already exists.');
    if (await this.admins.createQueryBuilder('admin').withDeleted().where('admin.phone = :whatsapp', { whatsapp: body.whatsapp }).getOne()) {
      throw new ConflictException('whatsapp already exists.');
    }
    const studentWhatsapp = await this.students.createQueryBuilder('student').withDeleted()
      .where('student.phone = :whatsapp OR student.whatsapp = :whatsapp', { whatsapp: body.whatsapp })
      .getOne();
    if (studentWhatsapp) throw new ConflictException('whatsapp already exists.');
    const teacherPhoneAsWhatsapp = this.teachers.createQueryBuilder('teacher').withDeleted()
      .where('teacher.phone = :whatsapp', { whatsapp: body.whatsapp });
    if (ignoreId) teacherPhoneAsWhatsapp.andWhere('teacher.id <> :ignoreId', { ignoreId });
    if (await teacherPhoneAsWhatsapp.getOne()) throw new ConflictException('whatsapp already exists.');

    const nationalId = this.nullableString(body.national_id);
    if (nationalId) {
      const nationalClash = this.teachers.createQueryBuilder('teacher').withDeleted()
        .where('teacher.national_id = :nationalId', { nationalId });
      if (ignoreId) nationalClash.andWhere('teacher.id <> :ignoreId', { ignoreId });
      if (await nationalClash.getOne()) throw new ConflictException('national_id already exists.');
    }

    const email = this.nullableString(body.email);
    if (email) {
      const emailClash = this.teachers.createQueryBuilder('teacher').withDeleted().where('teacher.email = :email', { email });
      if (ignoreId) emailClash.andWhere('teacher.id <> :ignoreId', { ignoreId });
      if (await emailClash.getOne()) throw new ConflictException('email already exists.');
    }
  }

  private async loadRoles(teacherIds: string[]): Promise<Map<string, { id: string; name: string }>> {
    const map = new Map<string, { id: string; name: string }>();
    if (teacherIds.length === 0) return map;
    const rows = await this.modelHasRoles.createQueryBuilder('link')
      .innerJoin(RoleEntity, 'role', 'role.id = link.role_id')
      .select(['link.model_id AS modelId', 'role.id AS roleId', 'role.name AS roleName'])
      .where('link.model_type = :modelType', { modelType: TEACHER_MODEL_TYPE })
      .andWhere('link.model_id IN (:...ids)', { ids: teacherIds })
      .getRawMany<{ modelId: string; roleId: string; roleName: string }>();
    for (const row of rows) {
      if (!map.has(String(row.modelId))) {
        map.set(String(row.modelId), { id: String(row.roleId), name: row.roleName });
      }
    }
    return map;
  }

  private mapList(row: TeacherEntity, role: { id: string; name: string } | null) {
    return {
      id: String(row.id),
      code: row.code,
      name: row.name,
      user_name: row.userName,
      phone: row.phone,
      active: Boolean(row.active),
      role: role?.name ?? null,
      role_id: role?.id ?? null,
    };
  }

  private mapDetail(row: TeacherEntity, role: { id: string; name: string } | null) {
    return {
      id: String(row.id),
      code: row.code,
      name: row.name,
      user_name: row.userName,
      email: row.email,
      phone: row.phone,
      whatsapp: row.whatsapp,
      national_id: row.nationalId,
      address: row.address,
      notes: row.notes,
      image: row.image,
      employment_type: row.employmentType,
      salary: row.salary,
      active: Boolean(row.active),
      role: role?.name ?? null,
      role_id: role?.id ?? null,
    };
  }
}
