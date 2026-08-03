import { Injectable } from '@nestjs/common';
import type { EntityManager } from 'typeorm';
import type { AuthenticatedSession } from '../auth/auth.service';

export const OPERATIONAL_AUDIT_TYPES = {
  finance: 'App\\Models\\Finance',
  studentTransactionDetail: 'App\\Models\\StudentTransactionDetail',
  teacherTransactionDetail: 'App\\Models\\TeacherTransactionDetail',
  examEnrollment: 'App\\Models\\ExamEnrollment',
  examGrade: 'App\\Models\\ExamGrade',
} as const;

export type OperationalAuditableType =
  (typeof OPERATIONAL_AUDIT_TYPES)[keyof typeof OPERATIONAL_AUDIT_TYPES];
export type OperationalAuditEvent = 'created' | 'updated' | 'deleted';

export interface OperationalAuditContext {
  principalType: AuthenticatedSession['principalType'];
  principalId: string;
  path?: string | null;
  ipAddress?: string | null;
  userAgent?: string | null;
}

export interface OperationalAuditWrite {
  context: OperationalAuditContext;
  event: OperationalAuditEvent;
  auditableType: OperationalAuditableType;
  auditableId: string;
  oldValues?: Record<string, unknown>;
  newValues?: Record<string, unknown>;
}

const ALLOWED_FIELDS: Record<OperationalAuditableType, ReadonlySet<string>> = {
  [OPERATIONAL_AUDIT_TYPES.finance]: new Set([
    'expenses_type_id', 'value', 'note', 'finance_date', 'deleted_at',
  ]),
  [OPERATIONAL_AUDIT_TYPES.studentTransactionDetail]: new Set([
    'discounted', 'paid', 'remain', 'payment_status_id', 'deleted_at',
  ]),
  [OPERATIONAL_AUDIT_TYPES.teacherTransactionDetail]: new Set([
    'discounted', 'bonus', 'paid', 'remain', 'payment_status_id', 'deleted_at',
  ]),
  [OPERATIONAL_AUDIT_TYPES.examEnrollment]: new Set([
    'name', 'image', 'test_date', 'group_id', 'academic_year_id', 'teacher_id',
    'subject_id', 'final_grade', 'grading_type', 'deleted_at',
  ]),
  [OPERATIONAL_AUDIT_TYPES.examGrade]: new Set([
    'grade', 'attend', 'academic_year_id', 'deleted_at',
  ]),
};

const ACTOR_TYPES: Record<OperationalAuditContext['principalType'], string> = {
  admin: 'Modules\\AdminRoleAuthModule\\Models\\Admin',
  teacher: 'App\\Models\\Teacher',
  student: 'App\\Models\\Student',
};

function boundedText(value: string | null | undefined, max: number): string | null {
  if (value == null) return null;
  const normalized = String(value).trim();
  return normalized === '' ? null : normalized.slice(0, max);
}

export function sanitizeOperationalAuditValues(
  auditableType: OperationalAuditableType,
  values: Record<string, unknown> | undefined,
): Record<string, string | number | boolean | null> {
  if (!values) return {};
  const allowed = ALLOWED_FIELDS[auditableType];
  const result: Record<string, string | number | boolean | null> = {};
  for (const [key, value] of Object.entries(values)) {
    if (!allowed.has(key)) continue;
    if (value === null || ['string', 'number', 'boolean'].includes(typeof value)) {
      result[key] = value as string | number | boolean | null;
    }
  }
  return result;
}

@Injectable()
export class OperationalAuditService {
  async append(manager: EntityManager, write: OperationalAuditWrite): Promise<void> {
    if (!/^[1-9][0-9]*$/.test(write.auditableId)) {
      throw new Error('Operational audit auditableId must be a positive integer string.');
    }
    if (!/^[1-9][0-9]*$/.test(write.context.principalId)) {
      throw new Error('Operational audit principalId must be a positive integer string.');
    }

    const oldValues = sanitizeOperationalAuditValues(write.auditableType, write.oldValues);
    const newValues = sanitizeOperationalAuditValues(write.auditableType, write.newValues);
    const now = new Date();

    await manager.query(
      `INSERT INTO audits
        (user_type, user_id, event, auditable_type, auditable_id, old_values, new_values,
         url, ip_address, user_agent, tags, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        ACTOR_TYPES[write.context.principalType],
        write.context.principalId,
        write.event,
        write.auditableType,
        write.auditableId,
        JSON.stringify(oldValues),
        JSON.stringify(newValues),
        boundedText(write.context.path?.split(/[?#]/, 1)[0], 65_535),
        boundedText(write.context.ipAddress, 45),
        boundedText(write.context.userAgent, 1023),
        'nest-operational',
        now,
        now,
      ],
    );
  }
}
