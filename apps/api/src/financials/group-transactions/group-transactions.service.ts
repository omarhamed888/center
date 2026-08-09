import {
  BadRequestException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, In, Repository } from 'typeorm';
import { StudentEntity } from '../../identity/entities/student.entity';
import { GroupEntity } from '../../groups/groups/entities/group.entity';
import { AcademicYearEntity } from '../../settings/academic-years/entities/academic-year.entity';
import { PaymentStatusEntity } from '../../settings/payment-statuses/entities/payment-status.entity';
import { StudentGroupEntity } from '../../people/students/entities/student-group.entity';
import {
  OPERATIONAL_AUDIT_TYPES,
  OperationalAuditService,
  type OperationalAuditContext,
} from '../../operational-audit/operational-audit.service';
import { StudentTransactionDetailEntity } from '../student-transactions/entities/student-transaction-detail.entity';
import { StudentTransactionEntity } from '../student-transactions/entities/student-transaction.entity';
import type {
  CreateGroupTransactionDto,
  GroupTransactionStudentLineDto,
  UpdateGroupTransactionDto,
} from './dto/group-transaction.dto';
import { resolveCrudListPage, type CrudListPageInput } from '../../common/pagination/crud-list-pagination';

const DEFAULT_LOCALE = 'ar';
/** Laravel group create: status 2 forces discounted = amount - paid */
const STATUS_DISCOUNTED = '2';

@Injectable()
export class GroupTransactionsService {
  constructor(
    private readonly source: DataSource,
    private readonly operationalAudit: OperationalAuditService,
    @InjectRepository(StudentTransactionEntity)
    private readonly headers: Repository<StudentTransactionEntity>,
    @InjectRepository(StudentTransactionDetailEntity)
    private readonly details: Repository<StudentTransactionDetailEntity>,
    @InjectRepository(GroupEntity) private readonly groups: Repository<GroupEntity>,
    @InjectRepository(StudentEntity) private readonly students: Repository<StudentEntity>,
    @InjectRepository(AcademicYearEntity)
    private readonly academicYears: Repository<AcademicYearEntity>,
    @InjectRepository(PaymentStatusEntity)
    private readonly paymentStatuses: Repository<PaymentStatusEntity>,
    @InjectRepository(StudentGroupEntity)
    private readonly studentGroups: Repository<StudentGroupEntity>,
  ) {}

  async list(query: CrudListPageInput = {}, preferredLocale = DEFAULT_LOCALE) {
    try {
      const page = resolveCrudListPage(query);
      const rows = await this.headers
        .createQueryBuilder('header')
        .leftJoin(
          'group_translations',
          'gt',
          'gt.group_id = header.group_id AND gt.locale = :locale',
          { locale: preferredLocale },
        )
        .leftJoin(
          'academic_year_translations',
          'ayt',
          'ayt.academic_year_id = header.academic_year_id AND ayt.locale = :locale',
          { locale: preferredLocale },
        )
        .leftJoin(
          'student_transaction_details',
          'detail',
          'detail.student_transaction_id = header.id AND detail.deleted_at IS NULL',
        )
        .select('header.id', 'id')
        .addSelect('header.group_id', 'group_id')
        .addSelect('header.billing_month', 'billing_month')
        .addSelect('header.academic_year_id', 'academic_year_id')
        .addSelect('gt.name', 'group_name')
        .addSelect('ayt.name', 'academic_year_name')
        .addSelect('COALESCE(SUM(detail.amount), 0)', 'total_amount')
        .addSelect('COALESCE(SUM(detail.discounted), 0)', 'total_discounted')
        .addSelect('COALESCE(SUM(detail.paid), 0)', 'total_paid')
        .addSelect('COALESCE(SUM(detail.remain), 0)', 'total_remain')
        .groupBy('header.id')
        .addGroupBy('header.group_id')
        .addGroupBy('header.billing_month')
        .addGroupBy('header.academic_year_id')
        .addGroupBy('gt.name')
        .addGroupBy('ayt.name')
        .orderBy('header.billing_month', 'DESC')
        .skip(page.skip)
        .take(page.take)
        .getRawMany<{
          id: string;
          group_id: string | null;
          billing_month: string;
          academic_year_id: string | null;
          group_name: string | null;
          academic_year_name: string | null;
          total_amount: string;
          total_discounted: string;
          total_paid: string;
          total_remain: string;
        }>();

      return rows.map((row) => ({
        id: String(row.id),
        group_id: row.group_id === null ? null : String(row.group_id),
        billing_month: row.billing_month,
        academic_year_id: row.academic_year_id === null ? null : String(row.academic_year_id),
        group_name: row.group_name ?? '-',
        academic_year_name: row.academic_year_name ?? '-',
        total_amount: Number(row.total_amount ?? 0),
        total_discounted: Number(row.total_discounted ?? 0),
        total_paid: Number(row.total_paid ?? 0),
        total_remain: Number(row.total_remain ?? 0),
        locale: preferredLocale,
        // Mirror Laravel actions canManage = group !== null
        can_manage: row.group_id != null,
      }));
    } catch {
      throw new ServiceUnavailableException('Group transactions service unavailable.');
    }
  }

  async show(id: string, preferredLocale = DEFAULT_LOCALE) {
    try {
      const header = await this.headers.findOne({ where: { id } });
      if (!header) throw new NotFoundException('Not found.');
      if (!header.groupId) {
        throw new BadRequestException(
          'Cannot manage this transaction because its group no longer exists.',
        );
      }
      const group = await this.groups.findOne({ where: { id: header.groupId } });
      if (!group) {
        throw new BadRequestException(
          'Cannot manage this transaction because its group no longer exists.',
        );
      }
      return this.mapShow(header, preferredLocale);
    } catch (error) {
      if (error instanceof NotFoundException || error instanceof BadRequestException) throw error;
      throw new ServiceUnavailableException('Group transactions service unavailable.');
    }
  }

  async create(body: CreateGroupTransactionDto, context: OperationalAuditContext) {
    this.assertDistinctStudents(body.students.map((line) => line.student_id));
    try {
      await this.assertUpsertFks(body);
      return await this.source.transaction(async (manager) => {
        const now = new Date();
        let header = await manager.findOne(StudentTransactionEntity, {
          where: {
            groupId: body.group_id,
            billingMonth: body.billing_month,
            academicYearId: body.academic_year_id,
          },
        });
        if (!header) {
          header = await manager.save(StudentTransactionEntity, {
            groupId: body.group_id,
            billingMonth: body.billing_month,
            academicYearId: body.academic_year_id,
            createdAt: now,
            updatedAt: now,
          });
        } else {
          header.updatedAt = now;
          await manager.save(StudentTransactionEntity, header);
        }

        await this.upsertStudentLines(manager, header.id, body.amount, body.students, now, context);
        const loaded = await manager.findOne(StudentTransactionEntity, { where: { id: header.id } });
        if (!loaded) throw new ServiceUnavailableException('Group transactions service unavailable.');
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
      throw new ServiceUnavailableException('Group transactions service unavailable.');
    }
  }

  async update(id: string, body: UpdateGroupTransactionDto, context: OperationalAuditContext) {
    this.assertDistinctStudents(body.students.map((line) => line.student_id));
    try {
      const existing = await this.headers.findOne({ where: { id } });
      if (!existing) throw new NotFoundException('Not found.');
      if (!existing.groupId) {
        throw new BadRequestException(
          'Cannot manage this transaction because its group no longer exists.',
        );
      }
      const group = await this.groups.findOne({ where: { id: existing.groupId } });
      if (!group) {
        throw new BadRequestException(
          'Cannot manage this transaction because its group no longer exists.',
        );
      }
      if (
        existing.groupId !== body.group_id
        || existing.billingMonth !== body.billing_month
        || existing.academicYearId !== body.academic_year_id
      ) {
        throw new BadRequestException(
          'group_id/billing_month/academic_year_id must match the transaction.',
        );
      }
      await this.assertUpsertFks(body);
      return await this.source.transaction(async (manager) => {
        const now = new Date();
        existing.updatedAt = now;
        await manager.save(StudentTransactionEntity, existing);
        await this.upsertStudentLines(manager, existing.id, body.amount, body.students, now, context);
        const loaded = await manager.findOne(StudentTransactionEntity, { where: { id: existing.id } });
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
      throw new ServiceUnavailableException('Group transactions service unavailable.');
    }
  }

  async remove(id: string, context: OperationalAuditContext) {
    try {
      const header = await this.headers.findOne({ where: { id } });
      if (!header) throw new NotFoundException('Not found.');
      await this.source.transaction(async (manager) => {
        const details = await manager.find(StudentTransactionDetailEntity, {
          where: { studentTransactionId: header.id },
        });
        for (const detail of details) {
          await manager.softDelete(StudentTransactionDetailEntity, { id: detail.id });
          await this.operationalAudit.append(manager, {
            context,
            event: 'deleted',
            auditableType: OPERATIONAL_AUDIT_TYPES.studentTransactionDetail,
            auditableId: String(detail.id),
            oldValues: this.auditValues(detail),
          });
        }
        await manager.getRepository(StudentTransactionEntity).softDelete({ id: header.id });
      });
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      throw new ServiceUnavailableException('Group transactions service unavailable.');
    }
  }

  /** Mirror create discounted rule for status id 2. */
  createDiscounted(paymentStatusId: string, amount: number, paid: number): number {
    if (String(paymentStatusId) === STATUS_DISCOUNTED) {
      return Number(amount) - Number(paid);
    }
    return 0;
  }

  assertDistinctStudents(studentIds: string[]) {
    if (new Set(studentIds).size !== studentIds.length) {
      throw new BadRequestException('student_id values must be distinct.');
    }
  }

  private async assertUpsertFks(body: CreateGroupTransactionDto | UpdateGroupTransactionDto) {
    const group = await this.groups.findOne({ where: { id: body.group_id } });
    if (!group) throw new BadRequestException('group_id is invalid.');
    const academicYear = await this.academicYears.findOne({ where: { id: body.academic_year_id } });
    if (!academicYear) throw new BadRequestException('academic_year_id is invalid.');

    const studentIds = [...new Set(body.students.map((line) => line.student_id))];
    const students = await this.students.find({ where: { id: In(studentIds) } });
    if (students.length !== studentIds.length) {
      throw new BadRequestException('student_id is invalid.');
    }
    const memberships = await this.studentGroups.find({
      where: {
        groupId: body.group_id,
        academicYearId: body.academic_year_id,
        studentId: In(studentIds),
      },
    });
    if (memberships.length !== studentIds.length) {
      throw new BadRequestException('student_id is not enrolled in this group for the academic year.');
    }

    const statusIds = [...new Set(body.students.map((line) => line.payment_status_id))];
    const statuses = await this.paymentStatuses.find({ where: { id: In(statusIds) } });
    if (statuses.length !== statusIds.length) {
      throw new BadRequestException('payment_status_id is invalid.');
    }
  }

  private async upsertStudentLines(
    manager: DataSource['manager'],
    headerId: string,
    amount: number,
    students: GroupTransactionStudentLineDto[],
    now: Date,
    context: OperationalAuditContext,
  ) {
    const repo = manager.getRepository(StudentTransactionDetailEntity);
    for (const line of students) {
      let detail = await repo.findOne({
        where: {
          studentTransactionId: headerId,
          studentId: line.student_id,
        },
      });
      const discounted = this.createDiscounted(line.payment_status_id, amount, line.paid);
      if (!detail) {
        detail = await repo.save({
          studentTransactionId: headerId,
          studentId: line.student_id,
          paymentDate: now,
          amount,
          paid: line.paid,
          remain: line.remain,
          paymentStatusId: line.payment_status_id,
          discounted,
          createdAt: now,
          updatedAt: now,
        });
        await this.operationalAudit.append(manager, {
          context,
          event: 'created',
          auditableType: OPERATIONAL_AUDIT_TYPES.studentTransactionDetail,
          auditableId: String(detail.id),
          newValues: this.auditValues(detail),
        });
      } else {
        const oldValues = this.auditValues(detail);
        detail.paymentDate = now;
        detail.amount = amount;
        detail.paid = line.paid;
        detail.remain = line.remain;
        detail.paymentStatusId = line.payment_status_id;
        detail.discounted = discounted;
        detail.updatedAt = now;
        detail = await repo.save(detail);
        await this.operationalAudit.append(manager, {
          context,
          event: 'updated',
          auditableType: OPERATIONAL_AUDIT_TYPES.studentTransactionDetail,
          auditableId: String(detail.id),
          oldValues,
          newValues: this.auditValues(detail),
        });
      }
    }
  }

  private auditValues(detail: StudentTransactionDetailEntity): Record<string, unknown> {
    return {
      discounted: Number(detail.discounted),
      paid: Number(detail.paid),
      remain: Number(detail.remain),
      payment_status_id: detail.paymentStatusId,
      deleted_at: detail.deletedAt?.toISOString() ?? null,
    };
  }

  private async mapShow(
    header: StudentTransactionEntity,
    preferredLocale: string,
    manager?: DataSource['manager'],
  ) {
    const detailRepo = manager
      ? manager.getRepository(StudentTransactionDetailEntity)
      : this.details;
    const lines = await detailRepo.find({
      where: { studentTransactionId: header.id },
      order: { id: 'DESC' },
    });
    const studentIds = lines
      .map((line) => line.studentId == null ? null : String(line.studentId))
      .filter((id): id is string => id != null);
    const studentRepo = manager ? manager.getRepository(StudentEntity) : this.students;
    const studentRows = studentIds.length > 0
      ? await studentRepo.find({ where: { id: In(studentIds) } })
      : [];
    const studentNames = new Map(studentRows.map((student) => [String(student.id), student.name]));

    let groupName = '-';
    let academicYearName = '-';
    if (header.groupId) {
      const groupRows = await (manager ?? this.source).query(
        `SELECT name FROM group_translations WHERE group_id = ? AND locale = ? LIMIT 1`,
        [header.groupId, preferredLocale],
      ) as Array<{ name: string }>;
      groupName = groupRows[0]?.name ?? '-';
    }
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
      group_id: header.groupId === null ? null : String(header.groupId),
      billing_month: header.billingMonth,
      academic_year_id: header.academicYearId === null ? null : String(header.academicYearId),
      group_name: groupName,
      academic_year_name: academicYearName,
      total_amount: lines.reduce((sum, line) => sum + Number(line.amount), 0),
      total_discounted: lines.reduce((sum, line) => sum + Number(line.discounted), 0),
      total_paid: lines.reduce((sum, line) => sum + Number(line.paid), 0),
      total_remain: lines.reduce((sum, line) => sum + Number(line.remain), 0),
      locale: preferredLocale,
      can_manage: header.groupId != null,
      transactions: lines.map((line) => ({
        id: String(line.id),
        student_id: line.studentId === null ? null : String(line.studentId),
        student_name: line.studentId === null
          ? '-'
          : studentNames.get(String(line.studentId)) ?? `الطالب ${line.studentId}`,
        amount: Number(line.amount),
        discounted: Number(line.discounted),
        paid: Number(line.paid),
        remain: Number(line.remain),
        payment_status_id: line.paymentStatusId === null ? null : String(line.paymentStatusId),
        payment_date: line.paymentDate ? line.paymentDate.toISOString() : null,
      })),
    };
  }
}
