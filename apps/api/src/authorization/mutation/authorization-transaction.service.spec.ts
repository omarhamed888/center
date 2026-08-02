import { DataSource } from 'typeorm';
import { AuthorizationAuditWriter } from '../audit/authorization-audit.writer';
import {
  assignmentCanBecomeEffectiveWithoutReauthorization,
  AuthorizationTransactionService,
  ChangePrimaryJobTitleCommand,
} from './authorization-transaction.service';

describe('AuthorizationTransactionService command boundary', () => {
  it('rejects unsafe audit identifiers before allocating a connection or starting a transaction', async () => {
    const source = { createQueryRunner: jest.fn() } as unknown as DataSource;
    const service = new AuthorizationTransactionService(source, {} as AuthorizationAuditWriter,
      { recompute: jest.fn() }, { evictPrincipal: jest.fn() });
    await expect(service.changePrimaryJobTitle({
      actor: { principalType: 'admin', principalId: '2' }, subject: { principalType: 'teacher', principalId: '8' },
      newJobTitleId: '3', expectedGlobalVersion: '1', expectedPrincipalVersion: '1', reasonCode: 'contains a space',
    })).rejects.toMatchObject({ code: 'invalid_command' });
    expect((source as unknown as { createQueryRunner: jest.Mock }).createQueryRunner).not.toHaveBeenCalled();
  });

  it('does not expose any caller-supplied scope-plan field on mutation commands', () => {
    const source = require('node:fs').readFileSync(require('node:path').resolve(__dirname, 'authorization-transaction.service.ts'), 'utf8');
    expect(source).not.toContain('requestedScopePlan');
  });

  it('rejects every runtime-invalid reason/request type before allocating a connection', async () => {
    const source = { createQueryRunner: jest.fn() } as unknown as DataSource;
    const service = new AuthorizationTransactionService(source, {} as AuthorizationAuditWriter,
      { recompute: jest.fn() }, { evictPrincipal: jest.fn() });
    const valid: ChangePrimaryJobTitleCommand = {
      actor: { principalType: 'admin', principalId: '2' }, subject: { principalType: 'teacher', principalId: '8' },
      newJobTitleId: '3', expectedGlobalVersion: '1', expectedPrincipalVersion: '1', reasonCode: 'approved',
    };
    for (const reasonCode of [undefined, null, 7, true, {}, [], '']) {
      await expect(service.changePrimaryJobTitle({ ...valid, reasonCode } as unknown as ChangePrimaryJobTitleCommand))
        .rejects.toMatchObject({ code: 'invalid_command' });
    }
    for (const requestId of [undefined, null, 7, true, {}, [], '']) {
      await expect(service.changePrimaryJobTitle({ ...valid, requestId } as unknown as ChangePrimaryJobTitleCommand))
        .rejects.toMatchObject({ code: 'invalid_command' });
    }
    expect((source as unknown as { createQueryRunner: jest.Mock }).createQueryRunner).not.toHaveBeenCalled();
  });

  it('classifies current, future, expired, revoked, and suspended exposure deterministically at the cutoff', () => {
    const cutoff = Date.UTC(2026, 0, 1);
    const matrix = [
      { name: 'current open', status: 'active', valid: cutoff - 1, expires: null, revoked: null, expected: true },
      { name: 'future open through 2031', status: 'active', valid: Date.UTC(2031, 0, 1), expires: null, revoked: null, expected: true },
      { name: 'future bounded', status: 'active', valid: cutoff + 10, expires: cutoff + 20, revoked: null, expected: true },
      { name: 'expired before cutoff', status: 'active', valid: cutoff - 20, expires: cutoff - 1, revoked: null, expected: false },
      { name: 'expires at cutoff', status: 'active', valid: cutoff - 20, expires: cutoff, revoked: null, expected: false },
      { name: 'invalid future window', status: 'active', valid: cutoff + 20, expires: cutoff + 10, revoked: null, expected: false },
      { name: 'current revoked', status: 'active', valid: cutoff - 20, expires: null, revoked: cutoff - 1, expected: false },
      { name: 'future cancelled now', status: 'active', valid: Date.UTC(2031, 0, 1), expires: null, revoked: cutoff, expected: false },
      { name: 'current suspended', status: 'suspended', valid: cutoff - 1, expires: null, revoked: null, expected: false },
      { name: 'future suspended', status: 'suspended', valid: Date.UTC(2031, 0, 1), expires: null, revoked: null, expected: false },
    ] as const;
    for (const row of matrix) expect(assignmentCanBecomeEffectiveWithoutReauthorization({
      authorizationStatus: row.status, validFromEpochMs: row.valid,
      expiresAtEpochMs: row.expires, revokedAtEpochMs: row.revoked,
    }, cutoff)).toBe(row.expected);
  });
});
