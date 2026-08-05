import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { FinanceEntity } from '../financials/expenses/entities/finance.entity';
import { StudentTransactionDetailEntity } from '../financials/student-transactions/entities/student-transaction-detail.entity';
import { TeacherTransactionDetailEntity } from '../financials/teacher-transactions/entities/teacher-transaction-detail.entity';
import { GroupEntity } from '../groups/groups/entities/group.entity';
import { GroupScheduleEntity } from '../groups/group-schedules/entities/group-schedule.entity';
import { StudentEntity } from '../identity/entities/student.entity';
import { TeacherEntity } from '../identity/entities/teacher.entity';
import { AdminEntity } from '../identity/entities/admin.entity';
import { ClassroomEntity } from '../settings/classrooms/entities/classroom.entity';
import type { DashboardCalendarQueryDto } from './dto/dashboard.dto';

const DEFAULT_LOCALE = 'ar';

type MonthBucket = {
  paid: number[];
  discounted: number[];
  exempt?: number[];
  bonus?: number[];
};

@Injectable()
export class DashboardService {
  constructor(
    private readonly source: DataSource,
    @InjectRepository(StudentEntity) private readonly students: Repository<StudentEntity>,
    @InjectRepository(TeacherEntity) private readonly teachers: Repository<TeacherEntity>,
    @InjectRepository(AdminEntity) private readonly admins: Repository<AdminEntity>,
    @InjectRepository(GroupEntity) private readonly groups: Repository<GroupEntity>,
    @InjectRepository(ClassroomEntity) private readonly classrooms: Repository<ClassroomEntity>,
    @InjectRepository(FinanceEntity) private readonly finances: Repository<FinanceEntity>,
    @InjectRepository(StudentTransactionDetailEntity)
    private readonly studentDetails: Repository<StudentTransactionDetailEntity>,
    @InjectRepository(TeacherTransactionDetailEntity)
    private readonly teacherDetails: Repository<TeacherTransactionDetailEntity>,
    @InjectRepository(GroupScheduleEntity)
    private readonly schedules: Repository<GroupScheduleEntity>,
  ) {}

  async metrics(preferredLocale = DEFAULT_LOCALE) {
    try {
      const academicYearId = await this.resolveCurrentAcademicYearId();
      const now = new Date();
      const year = now.getFullYear();

      const [
        totalStudentsActive,
        totalStudents,
        totalTeachers,
        totalAdmins,
        totalGroups,
        totalClassrooms,
      ] = await Promise.all([
        this.students.count({ where: { active: true } }),
        this.students.count(),
        this.teachers.count({ where: { active: true } }),
        this.admins.count({ where: { active: true } }),
        this.groups.count(),
        this.classrooms.count(),
      ]);

      let studentsWithGroup = 0;
      let studentsWithoutGroup = 0;
      if (academicYearId) {
        const enrolled = (await this.source.query(
          `SELECT DISTINCT sg.student_id AS student_id
           FROM student_groups sg
           INNER JOIN \`groups\` g
             ON g.id = sg.group_id
            AND g.deleted_at IS NULL
            AND g.academic_year_id = sg.academic_year_id
           WHERE sg.academic_year_id = ?`,
          [academicYearId],
        )) as Array<{ student_id: string | number }>;
        const enrolledSet = new Set(enrolled.map((r) => String(r.student_id)));
        studentsWithGroup = enrolledSet.size;
        const activeIds = await this.students.find({ where: { active: true }, select: ['id'] });
        studentsWithoutGroup = activeIds.filter((s) => !enrolledSet.has(String(s.id))).length;
      } else {
        studentsWithoutGroup = totalStudentsActive;
      }

      const studentMonthly = (await this.source.query(
        `SELECT MONTH(payment_date) AS month,
                COALESCE(SUM(paid), 0) AS paid,
                COALESCE(SUM(discounted), 0) AS discounted,
                COALESCE(SUM(amount - paid - discounted - remain), 0) AS exempt
         FROM student_transaction_details
         WHERE deleted_at IS NULL
           AND payment_date IS NOT NULL
           AND YEAR(payment_date) = ?
         GROUP BY MONTH(payment_date)`,
        [year],
      )) as Array<{ month: number; paid: string | number; discounted: string | number; exempt: string | number }>;

      const teacherMonthly = (await this.source.query(
        `SELECT MONTH(payment_date) AS month,
                COALESCE(SUM(paid), 0) AS paid,
                COALESCE(SUM(discounted), 0) AS discounted,
                COALESCE(SUM(bonus), 0) AS bonus
         FROM teacher_transaction_details
         WHERE deleted_at IS NULL
           AND payment_date IS NOT NULL
           AND YEAR(payment_date) = ?
         GROUP BY MONTH(payment_date)`,
        [year],
      )) as Array<{ month: number; paid: string | number; discounted: string | number; bonus: string | number }>;

      const studentChart = this.emptyMonthBuckets(['paid', 'discounted', 'exempt']);
      for (const row of studentMonthly) {
        const m = Number(row.month);
        if (m >= 1 && m <= 12) {
          studentChart.paid[m] = Number(row.paid ?? 0);
          studentChart.discounted[m] = Number(row.discounted ?? 0);
          studentChart.exempt![m] = Number(row.exempt ?? 0);
        }
      }

      const teacherChart = this.emptyMonthBuckets(['paid', 'discounted', 'bonus']);
      for (const row of teacherMonthly) {
        const m = Number(row.month);
        if (m >= 1 && m <= 12) {
          teacherChart.paid[m] = Number(row.paid ?? 0);
          teacherChart.discounted[m] = Number(row.discounted ?? 0);
          teacherChart.bonus![m] = Number(row.bonus ?? 0);
        }
      }

      const endDate = this.formatDate(now);
      const startDate = this.formatDate(this.addMonths(now, -6));

      const [financeSum, teachersPaySum, fundsSum] = await Promise.all([
        this.finances
          .createQueryBuilder('finance')
          .select('COALESCE(SUM(finance.value), 0)', 'total')
          .andWhere('finance.finance_date BETWEEN :start AND :end', { start: startDate, end: endDate })
          .getRawOne<{ total: string | number }>(),
        this.teacherDetails
          .createQueryBuilder('detail')
          .select('COALESCE(SUM(detail.total), 0)', 'total')
          .andWhere('detail.payment_date BETWEEN :start AND :end', {
            start: `${startDate} 00:00:00`,
            end: `${endDate} 23:59:59`,
          })
          .getRawOne<{ total: string | number }>(),
        this.studentDetails
          .createQueryBuilder('detail')
          .select('COALESCE(SUM(detail.paid), 0)', 'total')
          .andWhere('detail.payment_date BETWEEN :start AND :end', {
            start: `${startDate} 00:00:00`,
            end: `${endDate} 23:59:59`,
          })
          .getRawOne<{ total: string | number }>(),
      ]);

      const funds = Number(fundsSum?.total ?? 0);
      const expenses = Number(financeSum?.total ?? 0) + Number(teachersPaySum?.total ?? 0);
      const ratio = expenses !== 0 ? Number(((funds / expenses) * 100).toFixed(2)) : 0;
      const studentRatio =
        totalStudentsActive !== 0
          ? Math.round((studentsWithGroup / totalStudentsActive) * 100)
          : 0;

      let activeStudentsPayments = 0;
      let notActiveStudentsPayments = 0;
      if (academicYearId) {
        const activePay = (await this.source.query(
          `SELECT COALESCE(SUM(d.paid), 0) AS total
           FROM student_transaction_details d
           INNER JOIN student_transactions h
             ON h.id = d.student_transaction_id AND h.deleted_at IS NULL
           INNER JOIN student_groups sg
             ON sg.student_id = d.student_id AND sg.academic_year_id = ?
           INNER JOIN \`groups\` g
             ON g.id = sg.group_id
            AND g.deleted_at IS NULL
            AND g.academic_year_id = sg.academic_year_id
           WHERE d.deleted_at IS NULL
             AND h.academic_year_id = ?`,
          [academicYearId, academicYearId],
        )) as Array<{ total: string | number }>;
        activeStudentsPayments = Number(activePay[0]?.total ?? 0);

        const notActivePay = (await this.source.query(
          `SELECT COALESCE(SUM(d.paid), 0) AS total
           FROM student_transaction_details d
           INNER JOIN student_transactions h
             ON h.id = d.student_transaction_id AND h.deleted_at IS NULL
           WHERE d.deleted_at IS NULL
             AND h.academic_year_id <> ?
             AND d.student_id NOT IN (
               SELECT sg.student_id FROM student_groups sg
               INNER JOIN \`groups\` g
                 ON g.id = sg.group_id
                AND g.deleted_at IS NULL
                AND g.academic_year_id = sg.academic_year_id
               WHERE sg.academic_year_id = ?
             )`,
          [academicYearId, academicYearId],
        )) as Array<{ total: string | number }>;
        notActiveStudentsPayments = Number(notActivePay[0]?.total ?? 0);
      }

      const paymentRatio =
        notActiveStudentsPayments !== 0
          ? Math.round((activeStudentsPayments / notActiveStudentsPayments) * 100)
          : 0;

      return {
        academic_year_id: academicYearId,
        locale: preferredLocale,
        counts: {
          admins: totalAdmins,
          teachers: totalTeachers,
          students: totalStudents,
          students_active: totalStudentsActive,
          students_with_group: studentsWithGroup,
          students_without_group: studentsWithoutGroup,
          groups: totalGroups,
          classrooms: totalClassrooms,
        },
        student_chart: studentChart,
        teacher_chart: teacherChart,
        funds,
        expenses,
        ratio,
        student_ratio: studentRatio,
        active_students_payments: activeStudentsPayments,
        not_active_students_payments: notActiveStudentsPayments,
        payment_ratio: paymentRatio,
        window: { start_date: startDate, end_date: endDate },
      };
    } catch {
      throw new ServiceUnavailableException('Dashboard metrics unavailable.');
    }
  }

  async calendarEvents(query: DashboardCalendarQueryDto, preferredLocale = DEFAULT_LOCALE) {
    try {
      const academicYear = await this.resolveCurrentAcademicYear();
      if (!academicYear) return { data: [] as Array<Record<string, unknown>> };

      const yearStart = academicYear.start_date;
      const yearEnd = academicYear.end_date;
      const today = this.formatDate(new Date());
      let renderStart = query.start ?? today;
      let renderEnd = query.end ?? this.formatDate(this.addMonths(new Date(), 1));
      if (renderStart < yearStart) renderStart = yearStart;
      if (renderEnd > yearEnd) renderEnd = yearEnd;
      if (renderEnd < renderStart) return { data: [] as Array<Record<string, unknown>> };

      const scheduleRows = (await this.source.query(
        `SELECT gs.id AS schedule_id,
                gs.group_id AS group_id,
                gs.day_of_week AS day_of_week,
                gs.start_time AS start_time,
                gs.end_time AS end_time,
                COALESCE(gt.name, CONCAT('Group #', gs.group_id)) AS group_name,
                COALESCE(st.name, '') AS subject_name
         FROM group_schedules gs
         INNER JOIN \`groups\` g
           ON g.id = gs.group_id
          AND g.deleted_at IS NULL
          AND g.academic_year_id = ?
         INNER JOIN student_groups sg
           ON sg.group_id = g.id AND sg.academic_year_id = g.academic_year_id
         LEFT JOIN group_translations gt
           ON gt.group_id = g.id AND gt.locale = ?
         LEFT JOIN subject_translations st
           ON st.subject_id = gs.subject_id AND st.locale = ?
         GROUP BY gs.id, gs.group_id, gs.day_of_week, gs.start_time, gs.end_time, gt.name, st.name
         ORDER BY gs.day_of_week ASC, gs.start_time ASC`,
        [academicYear.id, preferredLocale, preferredLocale],
      )) as Array<{
        schedule_id: string | number;
        group_id: string | number;
        day_of_week: number | string;
        start_time: string;
        end_time: string;
        group_name: string;
        subject_name: string;
      }>;

      const events: Array<Record<string, unknown>> = [];
      const start = this.parseDate(renderStart);
      const end = this.parseDate(renderEnd);
      const cursor = new Date(start);

      while (cursor <= end) {
        // PHP uses Sunday-start weeks; JS getDay(): 0=Sun .. 6=Sat — matches day_of_week.
        const dow = cursor.getDay();
        const dateStr = this.formatDate(cursor);
        for (const schedule of scheduleRows) {
          if (Number(schedule.day_of_week) !== dow) continue;
          const startTime = String(schedule.start_time).slice(0, 8);
          const endTime = String(schedule.end_time).slice(0, 8);
          let backgroundColor = '#007BFF';
          if (dateStr === today) backgroundColor = '#28A745';
          else if (dateStr < today) backgroundColor = '#DC3545';
          events.push({
            id: `${schedule.schedule_id}-${dateStr}`,
            title: [schedule.group_name, schedule.subject_name].filter(Boolean).join(' · '),
            start: `${dateStr}T${startTime}`,
            end: `${dateStr}T${endTime}`,
            backgroundColor,
            textColor: '#fff',
            group_id: String(schedule.group_id),
            schedule_id: String(schedule.schedule_id),
          });
        }
        cursor.setDate(cursor.getDate() + 1);
      }

      return {
        filters: { start: renderStart, end: renderEnd, academic_year_id: academicYear.id },
        data: events,
      };
    } catch {
      throw new ServiceUnavailableException('Dashboard calendar unavailable.');
    }
  }

  private emptyMonthBuckets(keys: Array<keyof MonthBucket>): MonthBucket {
    const bucket: MonthBucket = { paid: [], discounted: [] };
    for (const key of keys) {
      const arr = Array.from({ length: 13 }, () => 0);
      (bucket as Record<string, number[]>)[key] = arr;
    }
    return bucket;
  }

  private async resolveCurrentAcademicYearId(): Promise<string | null> {
    const year = await this.resolveCurrentAcademicYear();
    return year?.id ?? null;
  }

  private async resolveCurrentAcademicYear(): Promise<{
    id: string;
    start_date: string;
    end_date: string;
  } | null> {
    const rows = (await this.source.query(
      `SELECT id, start_date, end_date FROM academic_years
       WHERE deleted_at IS NULL
         AND start_date <= CURDATE()
         AND end_date >= CURDATE()
       ORDER BY id ASC
       LIMIT 1`,
    )) as Array<{ id: string | number; start_date: string | Date; end_date: string | Date }>;
    if (!Array.isArray(rows) || rows.length === 0) return null;
    const row = rows[0];
    return {
      id: String(row.id),
      start_date: this.normalizeDate(row.start_date)!,
      end_date: this.normalizeDate(row.end_date)!,
    };
  }

  private normalizeDate(value: Date | string | null | undefined): string | null {
    if (value == null) return null;
    if (typeof value === 'string') return value.slice(0, 10);
    return value.toISOString().slice(0, 10);
  }

  private formatDate(value: Date): string {
    const y = value.getFullYear();
    const m = String(value.getMonth() + 1).padStart(2, '0');
    const d = String(value.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  private parseDate(value: string): Date {
    const [y, m, d] = value.split('-').map(Number);
    return new Date(y, m - 1, d);
  }

  private addMonths(value: Date, delta: number): Date {
    const next = new Date(value.getTime());
    next.setMonth(next.getMonth() + delta);
    return next;
  }
}
