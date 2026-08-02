import { IdentityRepository } from './identity.repository';

type Row = { id: string; active: boolean; password?: string };
function repository(rows: Row[]) {
  const query = {
    select: jest.fn().mockReturnThis(),
    addSelect: jest.fn().mockReturnThis(),
    where: jest.fn().mockReturnThis(),
    withDeleted: jest.fn().mockReturnThis(),
    limit: jest.fn().mockReturnThis(),
    getMany: jest.fn().mockResolvedValue(rows),
    getOne: jest.fn().mockResolvedValue(rows[0]),
  };
  return { createQueryBuilder: jest.fn(() => query), query };
}

describe('IdentityRepository', () => {
  it('uses admin, then teacher, then student precedence with explicit active checks', async () => {
    const admin = repository([{ id: '9007199254740993', active: true }]);
    const teacher = repository([{ id: '2', active: true }]);
    const student = repository([{ id: '3', active: true }]);
    const logger = { warn: jest.fn() } as any;
    const subject = new IdentityRepository(admin as any, teacher as any, student as any, logger);

    await expect(subject.findActiveByCodeOrUsername('shared-code')).resolves.toEqual({ type: 'admin', id: '9007199254740993', active: true });
    for (const source of [admin, teacher, student]) {
      expect(source.query.select).toHaveBeenCalledWith(['identity.id', 'identity.active']);
      expect(source.query.where).toHaveBeenCalledWith(
        '(identity.code COLLATE utf8mb4_unicode_ci = :identifier OR identity.user_name COLLATE utf8mb4_unicode_ci = :identifier)',
        { identifier: 'shared-code' },
      );
      expect(source.query.limit).toHaveBeenCalledWith(2);
      expect(source.query.withDeleted).not.toHaveBeenCalled();
    }
  });

  it('does not fall through an inactive higher-priority identity candidate', async () => {
    const subject = new IdentityRepository(
      repository([{ id: '1', active: false }]) as any,
      repository([{ id: '2', active: true }]) as any,
      repository([]) as any,
      { warn: jest.fn() } as any,
    );
    await expect(subject.findActiveByCodeOrUsername('same')).resolves.toBeUndefined();
  });

  it('fails closed when one identity table has an ambiguous code-or-username match', async () => {
    const logger = { warn: jest.fn() } as any;
    const subject = new IdentityRepository(
      repository([{ id: '1', active: true }, { id: '2', active: true }]) as any,
      repository([{ id: '3', active: true }]) as any,
      repository([]) as any,
      logger,
    );

    await expect(subject.findActiveByCodeOrUsername('ambiguous')).resolves.toBeUndefined();
    expect(logger.warn).toHaveBeenCalledWith(
      { event: 'identity_table_ambiguity', type: 'admin', count: 2 },
      IdentityRepository.name,
    );
    expect(JSON.stringify(logger.warn.mock.calls)).not.toContain('ambiguous');
  });

  it('logs collisions with types and count only, never identifier or personal data', async () => {
    const logger = { warn: jest.fn() } as any;
    const subject = new IdentityRepository(
      repository([{ id: '1', active: true }]) as any,
      repository([{ id: '2', active: true }]) as any,
      repository([]) as any,
      logger,
    );
    await subject.findActiveByCodeOrUsername('person@example.test');

    expect(logger.warn).toHaveBeenCalledWith(
      { event: 'identity_cross_table_collision', types: ['admin', 'teacher'], count: 2 },
      IdentityRepository.name,
    );
    expect(JSON.stringify(logger.warn.mock.calls)).not.toContain('person@example.test');
  });

  it('selects a password hash only for internal credential lookup and checks composite activity/deletion explicitly', async () => {
    const admin = repository([{ id: '1', active: true, password: '$2y$fixture' }]);
    const subject = new IdentityRepository(admin as any, repository([]) as any, repository([]) as any, { warn: jest.fn() } as any);
    await expect(subject.findCredentialByCodeOrUsername('admin')).resolves.toMatchObject({ type: 'admin', passwordHash: '$2y$fixture' });
    expect(admin.query.addSelect).toHaveBeenCalledWith('identity.password');
    await expect(subject.isActiveByCompositeId('admin', '1')).resolves.toBe(true);
    expect(admin.query.withDeleted).toHaveBeenCalled();
    expect(admin.query.where).toHaveBeenLastCalledWith('identity.id = :id AND identity.active = :active AND identity.deleted_at IS NULL', { id: '1', active: 1 });
  });
});
