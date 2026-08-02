import { Injectable } from '@nestjs/common';
import { QueryRunner } from 'typeorm';
import type { PrincipalType } from '../domain/authorization.types';

const forbiddenKey = /(password|secret|hash|token|cookie|ip_address|user_agent|email|phone|national_id|address|session)/i;
const metadataAllowlist = new Set(['operation', 'changedFields', 'scopeKeys', 'manifestVersion', 'count']);

function sanitized(value: unknown, depth = 0): unknown {
  if (depth > 4) return '[truncated]';
  if (value === null || typeof value === 'boolean' || typeof value === 'number') return value;
  if (typeof value === 'string') return value.slice(0, 255);
  if (Array.isArray(value)) return value.slice(0, 64).map((item) => sanitized(item, depth + 1));
  if (typeof value !== 'object') return undefined;
  return Object.fromEntries(Object.entries(value as Record<string, unknown>)
    .filter(([key]) => !forbiddenKey.test(key)).slice(0, 32)
    .map(([key, item]) => [key, sanitized(item, depth + 1)]).filter(([, item]) => item !== undefined));
}

export function sanitizeAuditMetadata(metadata: Readonly<Record<string, unknown>> | null): Record<string, unknown> | null {
  if (metadata === null) return null;
  return Object.fromEntries(Object.entries(metadata).filter(([key]) => metadataAllowlist.has(key) && !forbiddenKey.test(key))
    .map(([key, value]) => [key, sanitized(value)]));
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
    await queryRunner.query(`INSERT INTO authz_audit_events
      (transaction_id,occurred_at,category,event_type,outcome,actor_principal_type,actor_principal_id,
       subject_principal_type,subject_principal_id,target_type,target_key,reason_code,request_id,before_state,after_state,metadata,schema_version)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,1)`, [
      event.transactionId, event.occurredAt, event.category, event.eventType, event.outcome,
      event.actor?.principalType ?? null, event.actor?.principalId ?? null,
      event.subject?.principalType ?? null, event.subject?.principalId ?? null,
      event.targetType, event.targetKey, event.reasonCode ?? null, event.requestId ?? null,
      event.beforeState === undefined ? null : JSON.stringify(sanitized(event.beforeState)),
      event.afterState === undefined ? null : JSON.stringify(sanitized(event.afterState)),
      event.metadata === undefined ? null : JSON.stringify(sanitizeAuditMetadata(event.metadata ?? null)),
    ]);
  }
}
