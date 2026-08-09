import {
  BadRequestException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, In, IsNull, Repository } from 'typeorm';
import { TeacherEntity } from '../../identity/entities/teacher.entity';
import { GroupEntity } from '../../groups/groups/entities/group.entity';
import { AcademicYearEntity } from '../../settings/academic-years/entities/academic-year.entity';
import { PaymentStatusEntity } from '../../settings/payment-statuses/entities/payment-status.entity';
import { SubjectEntity } from '../../settings/subjects/entities/subject.entity';
import {
  OPERATIONAL_AUDIT_TYPES,
  OperationalAuditService,
  type OperationalAuditContext,
} from '../../operational-audit/operational-audit.service';
import type {
  CreateTeacherTransactionDto,
  TeacherTransactionLineDto,
  UpdateTeacherTransactionDto,
} from './dto/teacher-transaction.dto';
import { TeacherTransactionDetailEntity } from './entities/teacher-transaction-detail.entity';
import { TeacherTransactionEntity } from './entities/teacher-transaction.entity';
import { resolveCrudListPage, type CrudListPageInput } from '../../common/pagination/crud-list-pagination';

const DEFAULT_LOCALE = 'ar';

@Injectable()
export class TeacherTransactionsService {
  constructor(
    private readonly source: DataSource,
    private readonly operationalAudit: OperationalAuditService,
    @InjectRepository(TeacherTransactionEntity)
    private readonly headers: Repository<TeacherTransactionEntity>,
    @InjectRepository(TeacherTransactionDetailEntity)
    private readonly details: Repository<TeacherTransactionDetailEntity>,
    @InjectRepository(AcademicYearEntity)
    private readonly academicYears: Repository<AcademicYearEntity>,
    @InjectRepository(TeacherEntity) private readonly teachers: Repository<TeacherEntity>,
    @InjectRepository(GroupEntity) private readonly groups: Repository<GroupEntity>,
    @InjectRepository(SubjectEntity) private readonly subjects: Repository<SubjectEntity>,
    @InjectRepository(PaymentStatusEntity)
    private readonly paymentStatuses: Repository<PaymentStatusEntity>,
  ) {}

  async list(query: CrudListPageInput = {}, preferredLocale = DEFAULT_LOCALE) {
    try {
      const page = resolveCrudListPage(query);
      const rows = await this.headers
        .createQueryBuilder('header')
        .leftJoin(
          'academic_year_translations',
          'ayt',
          'ayt.academic_year_id = header.academic_year_id AND ayt.locale = :locale',
          { locale: preferredLocale },
        )
        .leftJoin('teacher_transaction_details', 'detail', 'detail.teacher_transaction_id = header.id AND detail.deleted_at IS NULL')
        .select('header.id', 'id')
        .addSelect('header.billing_month', 'billing_month')
        .addSelect('header.academic_year_id', 'academic_year_id')
        .addSelect('ayt.name', 'academic_year_name')
        .addSelect('COALESCE(SUM(detail.amount), 0)', 'total_amount')
        .addSelect('COALESCE(SUM(detail.discounted), 0)', 'total_discounted')
        .addSelect('COALESCE(SUM(detail.paid), 0)', 'total_paid')
        .addSelect('COALESCE(SUM(detail.bonus), 0)', 'total_bonus')
        .addSelect('COALESCE(SUM(detail.total), 0)', 'total_total')
        .groupBy('header.id')
        .addGroupBy('header.billing_month')
        .addGroupBy('header.academic_year_id')
        .addGroupBy('ayt.name')
        .orderBy('header.billing_month', 'ASC')
        .skip(page.skip)
        .take(page.take)
        .getRawMany<{
          id: string;
          billing_month: string;
          academic_year_id: string | null;
          academic_year_name: string | null;
          total_amount: string;
          total_discounted: string;
          total_paid: string;
          total_bonus: string;
          total_total: string;
        }>();

      return rows.map((row) => ({
        id: String(row.id),
        billing_month: row.billing_month,
        academic_year_id: row.academic_year_id === null ? null : String(row.academic_year_id),
        academic_year_name: row.academic_year_name ?? '-',
        total_amount: Number(row.total_amount ?? 0),
        total_discounted: Number(row.total_discounted ?? 0),
        total_paid: Number(row.total_paid ?? 0),
        total_bonus: Number(row.total_bonus ?? 0),
        total_total: Number(row.total_total ?? 0),
        locale: preferredLocale,
      }));
    } catch {
      throw new ServiceUnavailableException('Teacher transactions service unavailable.');
    }
  }

  async show(id: string, preferredLocale = DEFAULT_LOCALE) {
    try {
      const header = await this.headers.findOne({ where: { id } });
      if (!header) throw new NotFoundException('Not found.');
      return this.mapShow(header, preferredLocale);
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      throw new ServiceUnavailableException('Teacher transactions service unavailable.');
    }
  }

  async create(body: CreateTeacherTransactionDto, context: OperationalAuditContext) {
    try {
      await this.assertUpsertFks(body);
      return await this.source.transaction(async (manager) => {
        const now = new Date();
        let header = await manager.findOne(TeacherTransactionEntity, {
          where: {
            billingMonth: body.billing_month,
            academicYearId: body.academic_year_id,
          },
        });
        if (!header) {
          header = await manager.save(TeacherTransactionEntity, {
            billingMonth: body.billing_month,
            academicYearId: body.academic_year_id,
            createdAt: now,
            updatedAt: now,
          });
        } else {
          header.updatedAt = now;
          await manager.save(TeacherTransactionEntity, header);
        }

        await this.upsertLines(manager, header.id, body.lines, now, context);
        const loaded = await manager.findOne(TeacherTransactionEntity, { where: { id: header.id } });
        if (!loaded) throw new ServiceUnavailableException('Teacher transactions service unavailable.');
        return this.mapShow(loaded, DEFAULT_LOCALE, manager);
      });
    } catch (error) {
      if (
        error instanceof BadRequestException
        || error instanceof NotFoundException
        || error instanceof ServiceUnavailableException
      ) {
        throw error;
      }
      throw new ServiceUnavailableException('Teacher transactions service unavailable.');
    }
  }

  async update(id: string, body: UpdateTeacherTransactionDto, context: OperationalAuditContext) {
    try {
      const existing = await this.headers.findOne({ where: { id } });
      if (!existing) throw new NotFoundException('Not found.');
      // Livewire edit locks billing month / year to the header; reject body drift.
      if (
        existing.billingMonth !== body.billing_month
        || existing.academicYearId !== body.academic_year_id
      ) {
        throw new BadRequestException('billing_month/academic_year_id must match the transaction.');
      }
      await this.assertUpsertFks(body);
      return await this.source.transaction(async (manager) => {
        const now = new Date();
        existing.updatedAt = now;
        await manager.save(TeacherTransactionEntity, existing);
        await this.upsertLines(manager, existing.id, body.lines, now, context);
        const loaded = await manager.findOne(TeacherTransactionEntity, { where: { id: existing.id } });
        if (!loaded) throw new NotFoundException('Not found.');
        return this.mapShow(loaded, DEFAULT_LOCALE, manager);
      });
    } catch (error) {
      if (
        error instanceof NotFoundException
        || error instanceof BadRequestException
        || error instanceof ServiceUnavailableException
      ) {
        throw error;
      }
      throw new ServiceUnavailableException('Teacher transactions service unavailable.');
    }
  }

  async remove(id: string, context: OperationalAuditContext) {
    try {
      const header = await this.headers.findOne({ where: { id } });
      if (!header) throw new NotFoundException('Not found.');
      await this.source.transaction(async (manager) => {
        const details = await manager.find(TeacherTransactionDetailEntity, {
          where: { teacherTransactionId: header.id },
        });
        for (const detail of details) {
          await manager.softDelete(TeacherTransactionDetailEntity, { id: detail.id });
          await this.operationalAudit.append(manager, {
            context,
            event: 'deleted',
            auditableType: OPERATIONAL_AUDIT_TYPES.teacherTransactionDetail,
            auditableId: String(detail.id),
            oldValues: this.auditValues(detail),
          });
        }
        await manager.getRepository(TeacherTransactionEntity).softDelete({ id: header.id });
      });
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      throw new ServiceUnavailableException('Teacher transactions service unavailable.');
    }
  }

  /** Mirror repository total = amount - discounted + bonus. */
  computeTotal(amount: number, discounted: number, bonus: number): number {
    return Number(amount) - Number(discounted) + Number(bonus);
  }

  private async assertUpsertFks(body: CreateTeacherTransactionDto | UpdateTeacherTransactionDto) {
    const academicYear = await this.academicYears.findOne({ where: { id: body.academic_year_id } });
    if (!academicYear) throw new BadRequestException('academic_year_id is invalid.');

    const teacherIds = [...new Set(body.lines.map((line) => line.teacher_id))];
    const teachers = await this.teachers.find({ where: { id: In(teacherIds) } });
    if (teachers.length !== teacherIds.length) {
      throw new BadRequestException('teacher_id is invalid.');
    }

    const groupIds = [...new Set(
      body.lines.map((line) => line.group_id).filter((id): id is string => id != null && id !== ''),
    )];
    if (groupIds.length > 0) {
      const groups = await this.groups.find({ where: { id: In(groupIds) } });
      if (groups.length !== groupIds.length) {
        throw new BadRequestException('group_id is invalid.');
      }
    }

    const subjectIds = [...new Set(
      body.lines.map((line) => line.subject_id).filter((id): id is string => id != null && id !== ''),
    )];
    if (subjectIds.length > 0) {
      const subjects = await this.subjects.find({ where: { id: In(subjectIds) } });
      if (subjects.length !== subjectIds.length) {
        throw new BadRequestException('subject_id is invalid.');
      }
    }

    const statusIds = [...new Set(body.lines.map((line) => line.payment_status_id))];
    const statuses = await this.paymentStatuses.find({ where: { id: In(statusIds) } });
    if (statuses.length !== statusIds.length) {
      throw new BadRequestException('payment_status_id is invalid.');
    }
  }

  private async upsertLines(
    manager: DataSource['manager'],
    headerId: string,
    lines: TeacherTransactionLineDto[],
    now: Date,
    context: OperationalAuditContext,
  ) {
    const repo = manager.getRepository(TeacherTransactionDetailEntity);
    for (const line of lines) {
      const groupId = line.group_id && line.group_id !== '' ? line.group_id : null;
      const subjectId = line.subject_id && line.subject_id !== '' ? line.subject_id : null;
      const where = {
        teacherTransactionId: headerId,
        teacherId: line.teacher_id,
        groupId: groupId === null ? IsNull() : groupId,
        subjectId: subjectId === null ? IsNull() : subjectId,
      } as const;
      let detail = await repo.findOne({ where });
      const total = this.computeTotal(line.amount, line.discounted, line.bonus);
      if (!detail) {
        detail = await repo.save({
          teacherTransactionId: headerId,
          teacherId: line.teacher_id,
          groupId,
          subjectId,
          paymentType: line.payment_type,
          paymentDate: now,
          amount: line.amount,
          discounted: line.discounted,
          bonus: line.bonus,
          paid: line.paid,
          total,
          paymentStatusId: line.payment_status_id,
          createdAt: now,
          updatedAt: now,
        });
        await this.operationalAudit.append(manager, {
          context,
          event: 'created',
          auditableType: OPERATIONAL_AUDIT_TYPES.teacherTransactionDetail,
          auditableId: String(detail.id),
          newValues: this.auditValues(detail),
        });
      } else {
        const oldValues = this.auditValues(detail);
        detail.paymentType = line.payment_type;
        detail.paymentDate = now;
        detail.amount = line.amount;
        detail.discounted = line.discounted;
        detail.bonus = line.bonus;
        detail.paid = line.paid;
        detail.total = total;
        detail.paymentStatusId = line.payment_status_id;
        detail.updatedAt = now;
        detail = await repo.save(detail);
        await this.operationalAudit.append(manager, {
          context,
          event: 'updated',
          auditableType: OPERATIONAL_AUDIT_TYPES.teacherTransactionDetail,
          auditableId: String(detail.id),
          oldValues,
          newValues: this.auditValues(detail),
        });
      }
    }
  }

  private auditValues(detail: TeacherTransactionDetailEntity): Record<string, unknown> {
    return {
      discounted: Number(detail.discounted),
      bonus: Number(detail.bonus),
      paid: Number(detail.paid),
      payment_status_id: detail.paymentStatusId,
      deleted_at: detail.deletedAt?.toISOString() ?? null,
    };
  }

  private async mapShow(
    header: TeacherTransactionEntity,
    preferredLocale: string,
    manager?: DataSource['manager'],
  ) {
    const detailRepo = manager
      ? manager.getRepository(TeacherTransactionDetailEntity)
      : this.details;
    const lines = await detailRepo.find({
      where: { teacherTransactionId: header.id },
      order: { id: 'DESC' },
    });
    const teacherIds = [...new Set(lines.map((line) => line.teacherId).filter((id): id is string => id != null))];
    const groupIds = [...new Set(lines.map((line) => line.groupId).filter((id): id is string => id != null))];
    const subjectIds = [...new Set(lines.map((line) => line.subjectId).filter((id): id is string => id != null))];
    const teacherRepo = manager ? manager.getRepository(TeacherEntity) : this.teachers;
    const groupRepo = manager ? manager.getRepository(GroupEntity) : this.groups;
    const subjectRepo = manager ? manager.getRepository(SubjectEntity) : this.subjects;
    const [teacherRows, groupRows, subjectRows] = await Promise.all([
      teacherIds.length > 0 ? teacherRepo.find({ where: { id: In(teacherIds) } }) : [],
      groupIds.length > 0
        ? groupRepo.createQueryBuilder('group')
          .leftJoinAndSelect('group.translations', 'translation', 'translation.locale = :locale', { locale: preferredLocale })
          .where('group.id IN (:...ids)', { ids: groupIds })
          .getMany()
        : [],
      subjectIds.length > 0
        ? subjectRepo.createQueryBuilder('subject')
          .leftJoinAndSelect('subject.translations', 'translation', 'translation.locale = :locale', { locale: preferredLocale })
          .where('subject.id IN (:...ids)', { ids: subjectIds })
          .getMany()
        : [],
    ]);
    const teacherNames = new Map(teacherRows.map((teacher) => [String(teacher.id), teacher.name]));
    const groupNames = new Map(groupRows.map((group) => [
      String(group.id),
      group.translations[0]?.name ?? `المجموعة ${group.id}`,
    ]));
    const subjectNames = new Map(subjectRows.map((subject) => [
      String(subject.id),
      subject.translations[0]?.name ?? `المادة ${subject.id}`,
    ]));

    let academicYearName = '-';
    if (header.academicYearId) {
      const yearRows = await (manager ?? this.source).query(
        `SELECT name FROM academic_year_translations
         WHERE academic_year_id = ? AND locale = ? LIMIT 1`,
        [header.academicYearId, preferredLocale],
      ) as Array<{ name: string }>;
      academicYearName = yearRows[0]?.name ?? '-';
    }

    return {
      id: String(header.id),
      billing_month: header.billingMonth,
      academic_year_id: header.academicYearId === null ? null : String(header.academicYearId),
      academic_year_name: academicYearName,
      total_amount: lines.reduce((sum, line) => sum + Number(line.amount), 0),
      total_discounted: lines.reduce((sum, line) => sum + Number(line.discounted), 0),
      total_paid: lines.reduce((sum, line) => sum + Number(line.paid), 0),
      total_bonus: lines.reduce((sum, line) => sum + Number(line.bonus), 0),
      total_total: lines.reduce((sum, line) => sum + Number(line.total), 0),
      locale: preferredLocale,
      transactions: lines.map((line) => ({
        id: String(line.id),
        teacher_id: line.teacherId === null ? null : String(line.teacherId),
        teacher_name: line.teacherId === null
          ? '-'
          : teacherNames.get(String(line.teacherId)) ?? `المدرس ${line.teacherId}`,
        group_id: line.groupId === null ? null : String(line.groupId),
        group_name: line.groupId === null
          ? '-'
          : groupNames.get(String(line.groupId)) ?? `المجموعة ${line.groupId}`,
        subject_id: line.subjectId === null ? null : String(line.subjectId),
        subject_name: line.subjectId === null
          ? '-'
          : subjectNames.get(String(line.subjectId)) ?? `المادة ${line.subjectId}`,
        payment_type: line.paymentType,
        amount: Number(line.amount),
        discounted: Number(line.discounted),
        bonus: Number(line.bonus),
        paid: Number(line.paid),
        total: Number(line.total),
        payment_status_id: line.paymentStatusId === null ? null : String(line.paymentStatusId),
        payment_date: line.paymentDate ? line.paymentDate.toISOString() : null,
      })),
    };
  }
}
