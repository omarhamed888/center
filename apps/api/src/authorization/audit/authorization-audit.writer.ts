import { Injectable } from '@nestjs/common';
import { QueryRunner } from 'typeorm';
import type { PrincipalType } from '../domain/authorization.types';

const stableReason = /^[a-z][a-z0-9_.-]{0,95}$/;
const safeRequestId = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;
const stableCategory = /^[a-z][a-z0-9_.-]{0,63}$/;
const stableEvent = /^[a-z][a-z0-9_.-]{0,95}$/;
const printableTarget = /^[\x20-\x7e]{1,255}$/;

const eventAllowlists: Record<string, { before: readonly string[]; after: readonly string[]; metadata: readonly string[] }> = {
  'primary_job_title.changed': { before: ['primaryJobTitleId'], after: ['primaryJobTitleId'], metadata: ['operation', 'changedFields'] },
  'role_decision.set': { before: ['effect'], after: ['effect'], metadata: ['operation', 'count'] },
  'principal.suspended': { before: ['authorizationStatus'], after: ['authorizationStatus'], metadata: ['operation', 'changedFields'] },
  'assignment.revoked': { before: ['revokedAt'], after: ['revokedAt'], metadata: ['operation', 'changedFields'] },
};

export function assertValidAuditIdentifiers(reasonCode: string, requestId?: string): void {
  if (!stableReason.test(reasonCode)) throw new Error('Invalid authorization audit reasonCode.');
  if (requestId !== undefined && !safeRequestId.test(requestId)) throw new Error('Invalid authorization audit requestId.');
}

function safeScalar(value: unknown): unknown {
  if (value === null || typeof value === 'boolean') return value;
  if (typeof value === 'number' && Number.isSafeInteger(value)) return value;
  if (typeof value === 'string' && value.length <= 255 && !/[\u0000-\u001f\u007f]/.test(value)) return value;
  if (Array.isArray(value) && value.length <= 32 && value.every((item) => typeof item === 'string'
    && item.length <= 64 && !/[\u0000-\u001f\u007f]/.test(item))) return [...value];
  throw new Error('Authorization audit payload contains an unsupported value.');
}

function allowlistedRecord(value: unknown, allowedKeys: readonly string[]): Record<string, unknown> | null {
  if (value === undefined || value === null) return null;
  if (typeof value !== 'object' || Array.isArray(value)) throw new Error('Authorization audit payload must be an object.');
  const entries = Object.entries(value as Record<string, unknown>);
  if (entries.some(([key]) => !allowedKeys.includes(key))) throw new Error('Authorization audit payload contains a non-allowlisted field.');
  return Object.fromEntries(entries.map(([key, item]) => [key, safeScalar(item)]));
}

export function sanitizeAuditPayload(
  eventType: string,
  section: 'before' | 'after' | 'metadata',
  value: unknown,
): Record<string, unknown> | null {
  const policy = eventAllowlists[eventType];
  if (!policy) throw new Error('Unsupported authorization audit event type.');
  return allowlistedRecord(value, policy[section]);
}

export interface AuthorizationAuditWrite {
  transactionId: Buffer;
  occurredAt: Date;
  category: string;
  eventType: string;
  outcome: 'succeeded' | 'rejected' | 'conflict';
  actor: { principalType: PrincipalType; principalId: string } | null;
  subject: { principalType: PrincipalType; principalId: string } | null;
  targetType: string;
  targetKey: string;
  reasonCode?: string | null;
  requestId?: string | null;
  beforeState?: unknown;
  afterState?: unknown;
  metadata?: Readonly<Record<string, unknown>> | null;
}

@Injectable()
export class AuthorizationAuditWriter {
  async append(queryRunner: QueryRunner, event: AuthorizationAuditWrite): Promise<void> {
    if (!stableCategory.test(event.category) || !stableEvent.test(event.eventType)
      || !stableCategory.test(event.targetType) || !printableTarget.test(event.targetKey)) {
      throw new Error('Invalid authorization audit envelope.');
    }
    if (event.reasonCode !== undefined && event.reasonCode !== null) assertValidAuditIdentifiers(event.reasonCode, event.requestId ?? undefined);
    else if (event.requestId !== undefined && event.requestId !== null && !safeRequestId.test(event.requestId)) throw new Error('Invalid authorization audit requestId.');
    const beforeState = sanitizeAuditPayload(event.eventType, 'before', event.beforeState);
    const afterState = sanitizeAuditPayload(event.eventType, 'after', event.afterState);
    const metadata = sanitizeAuditPayload(event.eventType, 'metadata', event.metadata);

    await queryRunner.query(`INSERT INTO authz_audit_events
      (transaction_id,occurred_at,category,event_type,outcome,actor_principal_type,actor_principal_id,
       subject_principal_type,subject_principal_id,target_type,target_key,reason_code,request_id,before_state,after_state,metadata,schema_version)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,1)`, [
      event.transactionId, event.occurredAt, event.category, event.eventType, event.outcome,
      event.actor?.principalType ?? null, event.actor?.principalId ?? null,
      event.subject?.principalType ?? null, event.subject?.principalId ?? null,
      event.targetType, event.targetKey, event.reasonCode ?? null, event.requestId ?? null,
      beforeState === null ? null : JSON.stringify(beforeState),
      afterState === null ? null : JSON.stringify(afterState),
      metadata === null ? null : JSON.stringify(metadata),
    ]);
  }
}
