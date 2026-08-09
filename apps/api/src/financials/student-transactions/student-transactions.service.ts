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
import type {
  CreateStudentTransactionDto,
  UpdateStudentTransactionDto,
} from './dto/student-transaction.dto';
import { StudentTransactionDetailEntity } from './entities/student-transaction-detail.entity';
import { StudentTransactionEntity } from './entities/student-transaction.entity';
import { resolveCrudListPage, type CrudListPageInput } from '../../common/pagination/crud-list-pagination';

const DEFAULT_LOCALE = 'ar';
/** Laravel Livewire discount status id */
const STATUS_DISCOUNTED = '2';
/** Laravel create path: status 3 with remaining balance becomes discounted */
const STATUS_EXEMPT_LIKE = '3';

@Injectable()
export class StudentTransactionsService {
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
      // Mirror DBStudentTransactionRepository::getAll — aggregate by student/group/year
      const rows = await this.details
        .createQueryBuilder('detail')
        .innerJoin('detail.transaction', 'header')
        .innerJoin('students', 'student', 'student.id = detail.student_id AND student.deleted_at IS NULL')
        .innerJoin(
          'group_translations',
          'gt',
          'gt.group_id = header.group_id AND gt.locale = :locale',
          { locale: preferredLocale },
        )
        .innerJoin(
          'academic_year_translations',
          'ayt',
          'ayt.academic_year_id = header.academic_year_id AND ayt.locale = :locale',
          { locale: preferredLocale },
        )
        .select('detail.student_id', 'student_id')
        .addSelect('header.group_id', 'group_id')
        .addSelect('header.academic_year_id', 'academic_year_id')
        .addSelect('student.name', 'student_name')
        .addSelect('gt.name', 'group_name')
        .addSelect('ayt.name', 'academic_year_name')
        .addSelect('SUM(detail.amount)', 'total_amount')
        .addSelect('SUM(detail.discounted)', 'total_discounted')
        .addSelect('SUM(detail.paid)', 'total_paid')
        .addSelect('SUM(detail.remain)', 'total_remain')
        .groupBy('detail.student_id')
        .addGroupBy('header.group_id')
        .addGroupBy('header.academic_year_id')
        .addGroupBy('student.name')
        .addGroupBy('gt.name')
        .addGroupBy('ayt.name')
        .orderBy('header.academic_year_id', 'DESC')
        .skip(page.skip)
        .take(page.take)
        .getRawMany<{
          student_id: string;
          group_id: string;
          academic_year_id: string;
          student_name: string;
          group_name: string;
          academic_year_name: string;
          total_amount: string;
          total_discounted: string;
          total_paid: string;
          total_remain: string;
        }>();

      return rows.map((row) => ({
        student_id: String(row.student_id),
        group_id: String(row.group_id),
        academic_year_id: String(row.academic_year_id),
        student_name: row.student_name ?? '-',
        group_name: row.group_name ?? '-',
        academic_year_name: row.academic_year_name ?? '-',
        total_amount: Number(row.total_amount ?? 0),
        total_discounted: Number(row.total_discounted ?? 0),
        total_paid: Number(row.total_paid ?? 0),
        total_remain: Number(row.total_remain ?? 0),
        locale: preferredLocale,
        can_manage: row.student_id != null && row.group_id != null,
      }));
    } catch {
      throw new ServiceUnavailableException('Student transactions service unavailable.');
    }
  }

  async show(groupId: string, studentId: string, academicYearId: string) {
    try {
      await this.assertGroupAndStudentExist(groupId, studentId);
      const lines = await this.loadStudentPayments(groupId, studentId, academicYearId);
      if (lines.length === 0) throw new NotFoundException('Not found.');
      return this.mapShow(groupId, studentId, academicYearId, lines);
    } catch (error) {
      if (error instanceof NotFoundException || error instanceof BadRequestException) throw error;
      throw new ServiceUnavailableException('Student transactions service unavailable.');
    }
  }

  async create(body: CreateStudentTransactionDto, context: OperationalAuditContext) {
    this.assertDistinctBillingMonths(body.months.map((month) => month.billing_month));
    try {
      await this.assertCreateFks(body);
      const now = new Date();
      return await this.source.transaction(async (manager) => {
        for (const month of body.months) {
          let header = await manager.findOne(StudentTransactionEntity, {
            where: {
              groupId: body.group_id,
              billingMonth: month.billing_month,
              academicYearId: body.academic_year_id,
            },
          });
          if (!header) {
            header = await manager.save(StudentTransactionEntity, {
              groupId: body.group_id,
              billingMonth: month.billing_month,
              academicYearId: body.academic_year_id,
              createdAt: now,
              updatedAt: now,
            });
          }

          const existing = await manager.findOne(StudentTransactionDetailEntity, {
            where: {
              studentTransactionId: header.id,
              studentId: body.student_id,
            },
          });

          if (!existing) {
            const created = await manager.save(StudentTransactionDetailEntity, {
              studentTransactionId: header.id,
              studentId: body.student_id,
              paymentDate: now,
              amount: body.amount,
              paid: month.paid,
              remain: month.remain,
              paymentStatusId: month.payment_status_id,
              // Mirror create: status 2 → amount - paid; else 0
              discounted: this.createDiscounted(month.payment_status_id, body.amount, month.paid),
              createdAt: now,
              updatedAt: now,
            });
            await this.operationalAudit.append(manager, {
              context,
              event: 'created',
              auditableType: OPERATIONAL_AUDIT_TYPES.studentTransactionDetail,
              auditableId: String(created.id),
              newValues: this.auditValues(created),
            });
          } else {
            const oldValues = this.auditValues(existing);
            let statusId = month.payment_status_id;
            // Mirror: status 3 + remain > 0 → treat as discounted (2)
            if (statusId === STATUS_EXEMPT_LIKE && Number(existing.remain) > 0) {
              statusId = STATUS_DISCOUNTED;
            }
            const nextPaid = Number(existing.paid) + Number(month.paid);
            existing.paymentDate = now;
            existing.paid = nextPaid;
            existing.remain = month.remain;
            existing.paymentStatusId = statusId;
            existing.discounted = this.createDiscounted(statusId, body.amount, nextPaid);
            existing.updatedAt = now;
            const updated = await manager.save(StudentTransactionDetailEntity, existing);
            await this.operationalAudit.append(manager, {
              context,
              event: 'updated',
              auditableType: OPERATIONAL_AUDIT_TYPES.studentTransactionDetail,
              auditableId: String(updated.id),
              oldValues,
              newValues: this.auditValues(updated),
            });
          }
        }

        const lines = await this.loadStudentPayments(
          body.group_id,
          body.student_id,
          body.academic_year_id,
          manager,
        );
        return this.mapShow(body.group_id, body.student_id, body.academic_year_id, lines);
      });
    } catch (error) {
      if (
        error instanceof BadRequestException
        || error instanceof NotFoundException
        || error instanceof ServiceUnavailableException
      ) {
        throw error;
      }
      throw new ServiceUnavailableException('Student transactions service unavailable.');
    }
  }

  async update(
    groupId: string,
    studentId: string,
    body: UpdateStudentTransactionDto,
    context: OperationalAuditContext,
  ) {
    try {
      if (body.group_id !== groupId || body.student_id !== studentId) {
        throw new BadRequestException('Path group_id/student_id must match body.');
      }
      await this.assertGroupAndStudentExist(groupId, studentId);
      const academicYear = await this.academicYears.findOne({ where: { id: body.academic_year_id } });
      if (!academicYear) throw new BadRequestException('academic_year_id is invalid.');

      const lineIds = body.lines.map((line) => line.transaction_id);
      if (new Set(lineIds).size !== lineIds.length) {
        throw new BadRequestException('transaction_id values must be distinct.');
      }
      await this.assertPaymentStatusesExist(body.lines.map((line) => line.payment_status_id));

      const existingLines = await this.details.find({ where: { id: In(lineIds) } });
      if (existingLines.length !== lineIds.length) {
        throw new BadRequestException('transaction_id is invalid.');
      }
      const byId = new Map(existingLines.map((line) => [String(line.id), line]));

      return await this.source.transaction(async (manager) => {
        for (const line of body.lines) {
          const detail = byId.get(line.transaction_id);
          if (!detail) throw new BadRequestException('transaction_id is invalid.');
          // Ensure line belongs to this student/group/year
          if (!detail.studentTransactionId || detail.studentId !== studentId) {
            throw new BadRequestException('transaction_id is invalid.');
          }
          const header = await manager.findOne(StudentTransactionEntity, {
            where: { id: detail.studentTransactionId },
          });
          if (
            !header
            || header.groupId !== groupId
            || header.academicYearId !== body.academic_year_id
          ) {
            throw new BadRequestException('transaction_id is invalid.');
          }
          const oldValues = this.auditValues(detail);
          detail.paid = line.paid;
          detail.remain = line.remain;
          detail.discounted = line.discounted;
          detail.paymentStatusId = line.payment_status_id;
          detail.updatedAt = new Date();
          const updated = await manager.save(StudentTransactionDetailEntity, detail);
          await this.operationalAudit.append(manager, {
            context,
            event: 'updated',
            auditableType: OPERATIONAL_AUDIT_TYPES.studentTransactionDetail,
            auditableId: String(updated.id),
            oldValues,
            newValues: this.auditValues(updated),
          });
        }

        const lines = await this.loadStudentPayments(
          groupId,
          studentId,
          body.academic_year_id,
          manager,
        );
        if (lines.length === 0) throw new NotFoundException('Not found.');
        return this.mapShow(groupId, studentId, body.academic_year_id, lines);
      });
    } catch (error) {
      if (
        error instanceof NotFoundException
        || error instanceof BadRequestException
        || error instanceof ServiceUnavailableException
      ) {
        throw error;
      }
      throw new ServiceUnavailableException('Student transactions service unavailable.');
    }
  }

  async remove(
    groupId: string,
    studentId: string,
    academicYearId: string,
    context: OperationalAuditContext,
  ) {
    try {
      const headers = await this.headers.find({
        where: { groupId, academicYearId },
      });
      if (headers.length === 0) throw new NotFoundException('Not found.');

      // Intended Laravel destroy semantics: soft-delete this student's details only.
      // (Legacy repository captured student_id but soft-deleted every detail on the headers.)
      const deleted = await this.source.transaction(async (manager) => {
        let count = 0;
        for (const header of headers) {
          const details = await manager.find(StudentTransactionDetailEntity, {
            where: { studentTransactionId: header.id, studentId },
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
            count += 1;
          }
        }
        return count;
      });
      if (deleted === 0) throw new NotFoundException('Not found.');
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      throw new ServiceUnavailableException('Student transactions service unavailable.');
    }
  }

  /** Mirror create discounted rule for status id 2. */
  createDiscounted(paymentStatusId: string, amount: number, paid: number): number {
    if (String(paymentStatusId) === STATUS_DISCOUNTED) {
      return Number(amount) - Number(paid);
    }
    return 0;
  }

  assertDistinctBillingMonths(months: string[]) {
    if (new Set(months).size !== months.length) {
      throw new BadRequestException('billing_month values must be distinct.');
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

  private async assertCreateFks(body: CreateStudentTransactionDto) {
    await this.assertGroupAndStudentExist(body.group_id, body.student_id);
    const academicYear = await this.academicYears.findOne({ where: { id: body.academic_year_id } });
    if (!academicYear) throw new BadRequestException('academic_year_id is invalid.');
    const membership = await this.studentGroups.findOne({
      where: {
        groupId: body.group_id,
        studentId: body.student_id,
        academicYearId: body.academic_year_id,
      },
    });
    if (!membership) {
      throw new BadRequestException('student_id is not enrolled in this group for the academic year.');
    }
    await this.assertPaymentStatusesExist(body.months.map((month) => month.payment_status_id));
  }

  private async assertGroupAndStudentExist(groupId: string, studentId: string) {
    const group = await this.groups.findOne({ where: { id: groupId } });
    if (!group) throw new BadRequestException('group_id is invalid.');
    const student = await this.students.findOne({ where: { id: studentId } });
    if (!student) throw new BadRequestException('student_id is invalid.');
  }

  private async assertPaymentStatusesExist(ids: string[]) {
    const unique = [...new Set(ids.map(String))];
    const found = await this.paymentStatuses.find({ where: { id: In(unique) } });
    if (found.length !== unique.length) {
      throw new BadRequestException('payment_status_id is invalid.');
    }
  }

  private async loadStudentPayments(
    groupId: string,
    studentId: string,
    academicYearId: string,
    manager?: DataSource['manager'],
  ) {
    const repo = manager
      ? manager.getRepository(StudentTransactionDetailEntity)
      : this.details;
    // Mirror getAllStudentPyments — detail id DESC (RecordOrderScope)
    return repo
      .createQueryBuilder('detail')
      .innerJoinAndSelect('detail.transaction', 'header')
      .where('detail.student_id = :studentId', { studentId })
      .andWhere('header.group_id = :groupId', { groupId })
      .andWhere('header.academic_year_id = :academicYearId', { academicYearId })
      .orderBy('detail.id', 'DESC')
      .getMany();
  }

  private async mapShow(
    groupId: string,
    studentId: string,
    academicYearId: string,
    lines: StudentTransactionDetailEntity[],
  ) {
    const [student, groupRows, yearRows] = await Promise.all([
      this.students.findOne({ where: { id: studentId } }),
      this.source.query(
        'SELECT name FROM group_translations WHERE group_id = ? AND locale = ? LIMIT 1',
        [groupId, DEFAULT_LOCALE],
      ) as Promise<Array<{ name: string }>>,
      this.source.query(
        'SELECT name FROM academic_year_translations WHERE academic_year_id = ? AND locale = ? LIMIT 1',
        [academicYearId, DEFAULT_LOCALE],
      ) as Promise<Array<{ name: string }>>,
    ]);
    return {
      group_id: groupId,
      student_id: studentId,
      academic_year_id: academicYearId,
      student_name: student?.name ?? `الطالب ${studentId}`,
      group_name: groupRows[0]?.name ?? `المجموعة ${groupId}`,
      academic_year_name: yearRows[0]?.name ?? `العام ${academicYearId}`,
      total_amount: lines.reduce((sum, line) => sum + Number(line.amount), 0),
      total_discounted: lines.reduce((sum, line) => sum + Number(line.discounted), 0),
      total_paid: lines.reduce((sum, line) => sum + Number(line.paid), 0),
      total_remain: lines.reduce((sum, line) => sum + Number(line.remain), 0),
      transactions: lines.map((line) => ({
        id: String(line.id),
        student_transaction_id: line.studentTransactionId === null
          ? null
          : String(line.studentTransactionId),
        billing_month: line.transaction?.billingMonth ?? null,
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
