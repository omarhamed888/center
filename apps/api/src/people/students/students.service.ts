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
import { DataSource, EntityManager, Repository } from 'typeorm';
import type { AuthenticatedSession } from '../../auth/auth.service';
import { AdminEntity } from '../../identity/entities/admin.entity';
import { ModelHasRoleEntity } from '../../identity/entities/model-has-role.entity';
import { RoleEntity } from '../../identity/entities/role.entity';
import { StudentEntity } from '../../identity/entities/student.entity';
import { TeacherEntity } from '../../identity/entities/teacher.entity';
import { PaymentStatusEntity } from '../../settings/payment-statuses/entities/payment-status.entity';
import { TypeEntity } from '../../settings/types/entities/type.entity';
import { STUDENT_PAYMENT_STATUS_IDS, type CreateStudentDto, type UpdateStudentDto } from './dto/student.dto';
import type { SetStudentPasswordDto } from './dto/set-student-password.dto';
import { GroupEntity } from '../../groups/groups/entities/group.entity';
import { StudentGroupEntity } from './entities/student-group.entity';
import { resolveCrudListPage, type CrudListPageInput } from '../../common/pagination/crud-list-pagination';
import {
  parseStudentsXlsx,
  type StudentImportParseError,
  type StudentImportRow,
} from './students-xlsx';

const STUDENT_MODEL_TYPE = 'App\\Models\\Student';
const DEFAULT_PASSWORD = '123456789';
const BCRYPT_ROUNDS = 12;

/** Persist Laravel-compatible `$2y$` bcrypt hashes (bcryptjs emits `$2a$`/`$2b$`). */
export async function hashLaravelPassword(password: string): Promise<string> {
  const hash = await bcrypt.hash(password, BCRYPT_ROUNDS);
  if (hash.startsWith('$2a$') || hash.startsWith('$2b$')) return `$2y$${hash.slice(4)}`;
  return hash;
}

@Injectable()
export class StudentsService {
  constructor(
    private readonly source: DataSource,
    @InjectRepository(StudentEntity) private readonly students: Repository<StudentEntity>,
    @InjectRepository(AdminEntity) private readonly admins: Repository<AdminEntity>,
    @InjectRepository(TeacherEntity) private readonly teachers: Repository<TeacherEntity>,
    @InjectRepository(RoleEntity) private readonly roles: Repository<RoleEntity>,
    @InjectRepository(ModelHasRoleEntity) private readonly modelHasRoles: Repository<ModelHasRoleEntity>,
    @InjectRepository(TypeEntity) private readonly types: Repository<TypeEntity>,
    @InjectRepository(PaymentStatusEntity) private readonly paymentStatuses: Repository<PaymentStatusEntity>,
    @InjectRepository(GroupEntity) private readonly groups: Repository<GroupEntity>,
    @InjectRepository(StudentGroupEntity) private readonly studentGroups: Repository<StudentGroupEntity>,
  ) {}

  async list(query: CrudListPageInput = {}) {
    try {
      const page = resolveCrudListPage(query);
      const rows = await this.students.createQueryBuilder('student')
        .orderBy('student.name', 'ASC')
        .skip(page.skip)
        .take(page.take)
        .getMany();
      const roleByStudent = await this.loadRoles(rows.map((row) => String(row.id)));
      return rows.map((row) => this.mapList(row, roleByStudent.get(String(row.id)) ?? null));
    } catch {
      throw new ServiceUnavailableException('Students service unavailable.');
    }
  }

  async listRoleOptions() {
    try {
      const roles = await this.roles.find({
        where: { guardName: 'student' },
        order: { name: 'ASC' },
      });
      return roles.map((role) => ({ value: role.name, label: role.name }));
    } catch {
      throw new ServiceUnavailableException('Student roles service unavailable.');
    }
  }

  async listPaymentStatusOptions() {
    try {
      const rows = await this.paymentStatuses.createQueryBuilder('status')
        .leftJoinAndSelect('status.translations', 'translation')
        .where('status.id IN (:...ids)', { ids: [...STUDENT_PAYMENT_STATUS_IDS] })
        .andWhere('status.active = :active', { active: true })
        .orderBy('status.id', 'ASC')
        .getMany();
      return rows.map((status) => {
        const translation = status.translations.find((item) => item.locale === 'ar')
          ?? status.translations[0];
        return { value: String(status.id), label: translation?.name ?? String(status.id) };
      });
    } catch {
      throw new ServiceUnavailableException('Student payment status options unavailable.');
    }
  }

  async show(id: string) {
    try {
      const student = await this.students.findOne({ where: { id } });
      if (!student) throw new NotFoundException('Not found.');
      const roleByStudent = await this.loadRoles([id]);
      const groupIds = await this.loadGroupIds([id]);
      return this.mapDetail(student, roleByStudent.get(id) ?? null, groupIds.get(id) ?? []);
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      throw new ServiceUnavailableException('Students service unavailable.');
    }
  }

  async create(body: CreateStudentDto) {
    this.assertPasswordConfirmation(body.password, body.password_confirmation);
    try {
      await this.assertUniqueness(body);
      await this.assertTypeExists(body.type_id);
      await this.assertPaymentStatusExists(body.payment_status_id);
      const groups = await this.resolveGroups(body.group_ids);
      const role = await this.resolveStudentRole(body.role);
      const passwordHash = await hashLaravelPassword(
        body.password && body.password.length > 0 ? body.password : DEFAULT_PASSWORD,
      );
      const code = await this.allocateCode();
      const userName = await this.allocateUserName(body.name);
      return await this.source.transaction(async (manager) => {
        const saved = await manager.save(StudentEntity, {
          name: body.name.trim(),
          code,
          userName,
          typeId: body.type_id,
          email: this.nullableString(body.email),
          phone: body.phone,
          whatsapp: body.whatsapp,
          nationalId: this.nullableString(body.national_id),
          address: this.nullableString(body.address),
          notes: this.nullableString(body.notes),
          password: passwordHash,
          paymentStatusId: body.payment_status_id,
          image: this.nullableString(body.image),
          active: true,
          createdAt: new Date(),
          updatedAt: new Date(),
        });
        await manager.save(ModelHasRoleEntity, {
          roleId: role.id,
          modelId: String(saved.id),
          modelType: STUDENT_MODEL_TYPE,
        });
        const assigned = await this.assignGroups(manager, String(saved.id), groups);
        return this.mapDetail(saved, { id: role.id, name: role.name }, assigned);
      });
    } catch (error) {
      if (
        error instanceof ConflictException
        || error instanceof BadRequestException
        || error instanceof NotFoundException
      ) {
        throw error;
      }
      throw new ServiceUnavailableException('Students service unavailable.');
    }
  }

  async update(id: string, body: UpdateStudentDto) {
    this.assertPasswordConfirmation(body.password, body.password_confirmation);
    try {
      const student = await this.students.createQueryBuilder('student')
        .addSelect('student.password')
        .where('student.id = :id', { id })
        .getOne();
      if (!student) throw new NotFoundException('Not found.');
      await this.assertUniqueness(body, id);
      await this.assertTypeExists(body.type_id);
      await this.assertPaymentStatusExists(body.payment_status_id);
      const groups = await this.resolveGroups(body.group_ids);
      const role = await this.resolveStudentRole(body.role);
      const passwordHash = body.password && body.password.length > 0
        ? await hashLaravelPassword(body.password)
        : student.password;
      student.name = body.name.trim();
      student.typeId = body.type_id;
      student.email = this.nullableString(body.email);
      student.phone = body.phone;
      student.whatsapp = body.whatsapp;
      student.nationalId = this.nullableString(body.national_id);
      student.address = this.nullableString(body.address);
      student.notes = this.nullableString(body.notes);
      student.password = passwordHash;
      student.paymentStatusId = body.payment_status_id;
      if (body.image !== undefined && body.image !== null && body.image !== '') {
        student.image = body.image;
      }
      student.updatedAt = new Date();
      let assigned: string[] = [];
      await this.source.transaction(async (manager) => {
        await manager.save(student);
        await manager.delete(ModelHasRoleEntity, { modelId: id, modelType: STUDENT_MODEL_TYPE });
        await manager.save(ModelHasRoleEntity, {
          roleId: role.id,
          modelId: id,
          modelType: STUDENT_MODEL_TYPE,
        });
        await manager.delete(StudentGroupEntity, { studentId: id });
        assigned = await this.assignGroups(manager, id, groups);
      });
      return this.mapDetail(student, { id: role.id, name: role.name }, assigned);
    } catch (error) {
      if (
        error instanceof ConflictException
        || error instanceof BadRequestException
        || error instanceof NotFoundException
      ) {
        throw error;
      }
      throw new ServiceUnavailableException('Students service unavailable.');
    }
  }

  async remove(id: string, session?: AuthenticatedSession) {
    try {
      if (session?.principalType === 'student' && session.principalId === id) {
        throw new ConflictException('You cannot delete your own account.');
      }
      const student = await this.students.findOne({ where: { id } });
      if (!student) throw new NotFoundException('Not found.');
      await this.source.transaction(async (manager) => {
        await manager.delete(ModelHasRoleEntity, { modelId: id, modelType: STUDENT_MODEL_TYPE });
        await manager.delete(StudentGroupEntity, { studentId: id });
        await manager.softRemove(student);
      });
    } catch (error) {
      if (error instanceof NotFoundException || error instanceof ConflictException) throw error;
      throw new ServiceUnavailableException('Students service unavailable.');
    }
  }

  async changeActive(id: string, value: string, session?: AuthenticatedSession) {
    try {
      if (session?.principalType === 'student' && session.principalId === id) {
        return { type: 'error' as const, text: 'You cannot deactivate your own account.' };
      }
      const student = await this.students.findOne({ where: { id } });
      if (!student) {
        return { type: 'error' as const, text: 'Something went wrong during the process.' };
      }
      student.active = value === 'true';
      student.updatedAt = new Date();
      await this.students.save(student);
      return {
        type: 'success' as const,
        text: value === 'true' ? 'Record activated successfully.' : 'Record deactivated successfully.',
      };
    } catch {
      return { type: 'error' as const, text: 'Something went wrong.' };
    }
  }

  /**
   * Admin-assisted password set while public forgot/reset mail is deferred
   * (SMTP Crypt parity blocked). Auth cell: people.students update.
   */
  async setPassword(id: string, body: SetStudentPasswordDto) {
    this.assertPasswordConfirmation(body.password, body.password_confirmation);
    try {
      const student = await this.students.createQueryBuilder('student')
        .addSelect('student.password')
        .where('student.id = :id', { id })
        .getOne();
      if (!student) throw new NotFoundException('Not found.');
      student.password = await hashLaravelPassword(body.password);
      student.updatedAt = new Date();
      await this.students.save(student);
      return { id: String(student.id), updated: true as const };
    } catch (error) {
      if (error instanceof NotFoundException || error instanceof BadRequestException) throw error;
      throw new ServiceUnavailableException('Students service unavailable.');
    }
  }

  /**
   * Mirror PHP StudentImport (updateOrCreate by code, Spatie role_id, UniqueStudentSchedule).
   * Returns { imported, errors } like exam-grades import.
   *
   * Nest vs PHP gaps (documented intentionally):
   * - Allocates user_name on create (PHP import leaves user_name untouched/null).
   * - Hashes DEFAULT_PASSWORD via bcrypt each import (PHP reuses a fixed $2y$ hash literal).
   * - Does not write Laravel session import_errors flash.
   */
  async importFromExcel(buffer: Buffer) {
    try {
      const parsed = await parseStudentsXlsx(buffer);
      const errors: StudentImportParseError[] = [...parsed.errors];
      let imported = 0;

      for (const row of parsed.rows) {
        try {
          await this.importOneRow(row, errors);
          imported += 1;
        } catch (error) {
          if (
            error instanceof ConflictException
            || error instanceof BadRequestException
            || error instanceof NotFoundException
          ) {
            errors.push({
              row: row.row,
              error: error instanceof Error ? error.message : 'Row import failed.',
            });
            continue;
          }
          throw error;
        }
      }

      return { imported, errors };
    } catch (error) {
      if (error instanceof BadRequestException || error instanceof ServiceUnavailableException) {
        throw error;
      }
      throw new ServiceUnavailableException('Students service unavailable.');
    }
  }

  private async importOneRow(row: StudentImportRow, errors: StudentImportParseError[]) {
    await this.assertTypeExists(row.type_id);
    await this.assertPaymentStatusExists(row.payment_status_id);
    const role = await this.resolveStudentRoleById(row.role_id);
    const groups = row.group_ids.length > 0 ? await this.resolveGroups(row.group_ids) : [];
    const passwordHash = await hashLaravelPassword(DEFAULT_PASSWORD);

    const existing = row.code
      ? await this.students.createQueryBuilder('student')
        .addSelect('student.password')
        .where('student.code = :code', { code: row.code })
        .getOne()
      : null;

    if (existing) {
      await this.assertUniqueness(
        {
          phone: row.phone,
          whatsapp: row.whatsapp,
          national_id: row.national_id,
          email: row.email,
        },
        String(existing.id),
      );
      existing.name = row.name;
      existing.typeId = row.type_id;
      existing.email = row.email;
      existing.phone = row.phone;
      existing.whatsapp = row.whatsapp;
      existing.nationalId = row.national_id;
      existing.address = row.address;
      existing.notes = row.notes;
      existing.image = row.image;
      existing.paymentStatusId = row.payment_status_id;
      existing.password = passwordHash;
      existing.updatedAt = new Date();

      await this.source.transaction(async (manager) => {
        await manager.save(existing);
        await manager.delete(ModelHasRoleEntity, {
          modelId: String(existing.id),
          modelType: STUDENT_MODEL_TYPE,
        });
        await manager.save(ModelHasRoleEntity, {
          roleId: role.id,
          modelId: String(existing.id),
          modelType: STUDENT_MODEL_TYPE,
        });
        const groupResult = await this.assignGroupsReporting(manager, String(existing.id), groups);
        for (const groupId of groupResult.conflicts) {
          errors.push({
            row: row.row,
            error: `Conflicting Schedule for Group ID: ${groupId}`,
          });
        }
      });
      return;
    }

    await this.assertUniqueness({
      phone: row.phone,
      whatsapp: row.whatsapp,
      national_id: row.national_id,
      email: row.email,
    });
    const code = row.code ?? await this.allocateCode();
    if (row.code) {
      const codeTaken = await this.students.createQueryBuilder('student')
        .withDeleted()
        .where('student.code = :code', { code })
        .getOne();
      if (codeTaken) throw new ConflictException('code already exists.');
    }
    const userName = await this.allocateUserName(row.name);

    await this.source.transaction(async (manager) => {
      const saved = await manager.save(StudentEntity, {
        name: row.name,
        code,
        userName,
        typeId: row.type_id,
        email: row.email,
        phone: row.phone,
        whatsapp: row.whatsapp,
        nationalId: row.national_id,
        address: row.address,
        notes: row.notes,
        password: passwordHash,
        paymentStatusId: row.payment_status_id,
        image: row.image,
        active: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      });
      await manager.save(ModelHasRoleEntity, {
        roleId: role.id,
        modelId: String(saved.id),
        modelType: STUDENT_MODEL_TYPE,
      });
      const groupResult = await this.assignGroupsReporting(manager, String(saved.id), groups);
      for (const groupId of groupResult.conflicts) {
        errors.push({
          row: row.row,
          error: `Conflicting Schedule for Group ID: ${groupId}`,
        });
      }
    });
  }

  private async resolveStudentRoleById(roleId: string): Promise<RoleEntity> {
    const role = await this.roles.findOne({
      where: { id: roleId, guardName: 'student' },
    });
    if (!role) throw new BadRequestException('role_id is invalid.');
    return role;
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
      const code = `STU${Date.now().toString(36).toUpperCase()}${randomBytes(2).toString('hex').toUpperCase()}`;
      const existing = await this.students.createQueryBuilder('student')
        .withDeleted()
        .where('student.code = :code', { code })
        .getOne();
      if (!existing) return code;
    }
    throw new ServiceUnavailableException('Students service unavailable.');
  }

  private slugifyUserName(name: string): string {
    const slug = name
      .normalize('NFKD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 200);
    return slug.length > 0 ? slug : 'student';
  }

  private async allocateUserName(name: string, ignoreId?: string): Promise<string> {
    const base = this.slugifyUserName(name);
    let candidate = base;
    let counter = 1;
    for (;;) {
      const studentClash = this.students.createQueryBuilder('student').withDeleted()
        .where('student.user_name = :userName', { userName: candidate });
      if (ignoreId) studentClash.andWhere('student.id <> :ignoreId', { ignoreId });
      const taken = Boolean(await studentClash.getOne())
        || Boolean(await this.admins.createQueryBuilder('admin').withDeleted()
          .where('admin.user_name = :userName', { userName: candidate }).getOne())
        || Boolean(await this.teachers.createQueryBuilder('teacher').withDeleted()
          .where('teacher.user_name = :userName', { userName: candidate }).getOne());
      if (!taken) return candidate;
      candidate = `${base}_${counter}`;
      counter += 1;
      if (counter > 10_000) throw new ServiceUnavailableException('Students service unavailable.');
    }
  }

  private async resolveStudentRole(roleName: string): Promise<RoleEntity> {
    const role = await this.roles.findOne({
      where: { name: roleName.trim(), guardName: 'student' },
    });
    if (!role) throw new BadRequestException('role is invalid.');
    return role;
  }

  private async assertTypeExists(typeId: string) {
    const type = await this.types.findOne({ where: { id: typeId } });
    if (!type) throw new BadRequestException('type_id is invalid.');
  }

  private async assertPaymentStatusExists(paymentStatusId: string) {
    if (!(STUDENT_PAYMENT_STATUS_IDS as readonly string[]).includes(paymentStatusId)) {
      throw new BadRequestException('payment_status_id is invalid.');
    }
    const status = await this.paymentStatuses.findOne({ where: { id: paymentStatusId } });
    if (!status) throw new BadRequestException('payment_status_id is invalid.');
  }

  private async resolveGroups(groupIds: string[]): Promise<GroupEntity[]> {
    const uniqueIds = [...new Set(groupIds.map((id) => String(id)))];
    const rows = await this.groups.createQueryBuilder('grp')
      .where('grp.id IN (:...ids)', { ids: uniqueIds })
      .getMany();
    if (rows.length !== uniqueIds.length) {
      throw new BadRequestException('group_ids contains an invalid group.');
    }
    return rows;
  }

  /**
   * Mirror Laravel DBStudentsRepository + UniqueStudentSchedule:
   * skip groups with schedule conflicts; otherwise insert student_groups.
   */
  private async assignGroups(
    manager: EntityManager,
    studentId: string,
    groups: GroupEntity[],
  ): Promise<string[]> {
    const result = await this.assignGroupsReporting(manager, studentId, groups);
    return result.assigned;
  }

  /** Like assignGroups, but surfaces schedule-conflict group ids for Excel import errors. */
  private async assignGroupsReporting(
    manager: EntityManager,
    studentId: string,
    groups: GroupEntity[],
  ): Promise<{ assigned: string[]; conflicts: string[] }> {
    const assigned: string[] = [];
    const conflicts: string[] = [];
    for (const group of groups) {
      const groupId = String(group.id);
      const existingGroup = await manager.findOne(StudentGroupEntity, {
        where: { studentId, groupId },
      });
      if (existingGroup) continue;

      const conflict = await this.hasScheduleConflict(manager, studentId, groupId);
      if (conflict) {
        conflicts.push(groupId);
        continue;
      }
      const yearId = group.academicYearId == null ? null : String(group.academicYearId);
      if (yearId) {
        const existingYear = await manager.findOne(StudentGroupEntity, {
          where: { studentId, academicYearId: yearId },
        });
        if (existingYear) continue;
      }
      await manager.save(StudentGroupEntity, {
        studentId,
        groupId,
        academicYearId: yearId,
        createdAt: new Date(),
        updatedAt: new Date(),
      });
      assigned.push(groupId);
    }
    return { assigned, conflicts };
  }

  private async hasScheduleConflict(
    manager: EntityManager,
    studentId: string,
    groupId: string,
  ): Promise<boolean> {
    const rows = await manager.query(
      `SELECT 1 AS hit
       FROM group_schedules AS new_schedules
       WHERE new_schedules.group_id = ?
         AND EXISTS (
           SELECT 1
           FROM group_schedules AS existing_schedules
           INNER JOIN student_groups
             ON student_groups.group_id = existing_schedules.group_id
           INNER JOIN \`groups\` AS enrolled_group
             ON enrolled_group.id = student_groups.group_id
           INNER JOIN \`groups\` AS target_group
             ON target_group.id = ?
           WHERE student_groups.student_id = ?
             AND student_groups.academic_year_id = target_group.academic_year_id
             AND existing_schedules.day_of_week = new_schedules.day_of_week
             AND (
               (new_schedules.start_time BETWEEN existing_schedules.start_time AND existing_schedules.end_time)
               OR (new_schedules.end_time BETWEEN existing_schedules.start_time AND existing_schedules.end_time)
               OR (new_schedules.start_time <= existing_schedules.start_time AND new_schedules.end_time >= existing_schedules.end_time)
               OR (existing_schedules.start_time <= new_schedules.start_time AND existing_schedules.end_time >= new_schedules.end_time)
             )
         )
       LIMIT 1`,
      [groupId, groupId, studentId],
    ) as Array<{ hit: number }>;
    return rows.length > 0;
  }

  private async assertUniqueness(
    body: Pick<CreateStudentDto, 'phone' | 'whatsapp' | 'national_id' | 'email'>,
    ignoreId?: string,
  ) {
    // Phone/whatsapp uniqueness is commented out in Laravel StudentRequest; keep national_id + email.
    const nationalId = this.nullableString(body.national_id);
    if (nationalId) {
      const nationalClash = this.students.createQueryBuilder('student').withDeleted()
        .where('student.national_id = :nationalId', { nationalId });
      if (ignoreId) nationalClash.andWhere('student.id <> :ignoreId', { ignoreId });
      if (await nationalClash.getOne()) throw new ConflictException('national_id already exists.');
    }

    const email = this.nullableString(body.email);
    if (email) {
      const emailClash = this.students.createQueryBuilder('student').withDeleted()
        .where('student.email = :email', { email });
      if (ignoreId) emailClash.andWhere('student.id <> :ignoreId', { ignoreId });
      if (await emailClash.getOne()) throw new ConflictException('email already exists.');
    }
  }

  private async loadRoles(studentIds: string[]): Promise<Map<string, { id: string; name: string }>> {
    const map = new Map<string, { id: string; name: string }>();
    if (studentIds.length === 0) return map;
    const rows = await this.modelHasRoles.createQueryBuilder('link')
      .innerJoin(RoleEntity, 'role', 'role.id = link.role_id')
      .select(['link.model_id AS modelId', 'role.id AS roleId', 'role.name AS roleName'])
      .where('link.model_type = :modelType', { modelType: STUDENT_MODEL_TYPE })
      .andWhere('link.model_id IN (:...ids)', { ids: studentIds })
      .getRawMany<{ modelId: string; roleId: string; roleName: string }>();
    for (const row of rows) {
      if (!map.has(String(row.modelId))) {
        map.set(String(row.modelId), { id: String(row.roleId), name: row.roleName });
      }
    }
    return map;
  }

  private async loadGroupIds(studentIds: string[]): Promise<Map<string, string[]>> {
    const map = new Map<string, string[]>();
    if (studentIds.length === 0) return map;
    const rows = await this.studentGroups.createQueryBuilder('link')
      .select(['link.student_id AS studentId', 'link.group_id AS groupId'])
      .where('link.student_id IN (:...ids)', { ids: studentIds })
      .getRawMany<{ studentId: string; groupId: string }>();
    for (const row of rows) {
      const key = String(row.studentId);
      const list = map.get(key) ?? [];
      list.push(String(row.groupId));
      map.set(key, list);
    }
    return map;
  }

  private mapList(row: StudentEntity, role: { id: string; name: string } | null) {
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

  private mapDetail(
    row: StudentEntity,
    role: { id: string; name: string } | null,
    groupIds: string[],
  ) {
    return {
      id: String(row.id),
      code: row.code,
      name: row.name,
      user_name: row.userName,
      type_id: row.typeId == null ? null : String(row.typeId),
      email: row.email,
      phone: row.phone,
      whatsapp: row.whatsapp,
      national_id: row.nationalId,
      address: row.address,
      notes: row.notes,
      image: row.image,
      payment_status_id: row.paymentStatusId == null ? null : String(row.paymentStatusId),
      group_ids: groupIds,
      active: Boolean(row.active),
      role: role?.name ?? null,
      role_id: role?.id ?? null,
    };
  }
}
