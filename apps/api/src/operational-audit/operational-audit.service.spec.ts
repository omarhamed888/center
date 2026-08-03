import { OPERATIONAL_AUDIT_TYPES, OperationalAuditService, sanitizeOperationalAuditValues } from './operational-audit.service';

describe('OperationalAuditService', () => {
  it('keeps only primitive allowlisted fields', () => {
    expect(sanitizeOperationalAuditValues(OPERATIONAL_AUDIT_TYPES.finance, {
      expenses_type_id: '2',
      value: 42.5,
      note: null,
      access_token: 'never',
      nested: { secret: true },
    })).toEqual({ expenses_type_id: '2', value: 42.5, note: null });
  });

  it('appends a parameterized legacy-compatible audit row', async () => {
    const manager = { query: jest.fn().mockResolvedValue(undefined) } as any;
    const service = new OperationalAuditService();
    await service.append(manager, {
      context: {
        principalType: 'admin',
        principalId: '7',
        path: '/api/v1/financials/expenses/9?token=never',
        ipAddress: '127.0.0.1',
        userAgent: 'test-agent',
      },
      event: 'updated',
      auditableType: OPERATIONAL_AUDIT_TYPES.finance,
      auditableId: '9',
      oldValues: { value: '10.00', password: 'never' },
      newValues: { value: '12.00', password: 'never' },
    });

    expect(manager.query).toHaveBeenCalledTimes(1);
    const [sql, parameters] = manager.query.mock.calls[0];
    expect(sql).toContain('INSERT INTO audits');
    expect(parameters).toEqual(expect.arrayContaining([
      'Modules\\AdminRoleAuthModule\\Models\\Admin',
      '7',
      'updated',
      OPERATIONAL_AUDIT_TYPES.finance,
      '9',
      '/api/v1/financials/expenses/9',
      'nest-operational',
    ]));
    expect(JSON.stringify(parameters)).not.toContain('password');
    expect(JSON.stringify(parameters)).not.toContain('token=never');
  });

  it('rejects invalid identifiers before writing', async () => {
    const manager = { query: jest.fn() } as any;
    await expect(new OperationalAuditService().append(manager, {
      context: { principalType: 'admin', principalId: '1' },
      event: 'created',
      auditableType: OPERATIONAL_AUDIT_TYPES.examEnrollment,
      auditableId: '../1',
    })).rejects.toThrow('auditableId');
    expect(manager.query).not.toHaveBeenCalled();
  });
});
