import { DataSource } from 'typeorm';
import { AuthorizationAuditWriter } from '../audit/authorization-audit.writer';
import { AuthorizationTransactionService } from './authorization-transaction.service';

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
});
