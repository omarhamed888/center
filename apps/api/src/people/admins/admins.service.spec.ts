import { BadRequestException, ConflictException } from '@nestjs/common';
import { AdminsService, hashLaravelPassword } from './admins.service';

describe('AdminsService helpers', () => {
  it('hashes passwords as Laravel-compatible $2y$ bcrypt', async () => {
    const hash = await hashLaravelPassword('123456789');
    expect(hash.startsWith('$2y$12$')).toBe(true);
    expect(hash).toHaveLength(60);
  });

  it('rejects mismatched password confirmation before persistence', async () => {
    const service = Object.create(AdminsService.prototype) as AdminsService;
    expect(() => (service as unknown as {
      assertPasswordConfirmation: (password?: string | null, confirmation?: string | null) => void;
    }).assertPasswordConfirmation('secret123', 'other')).toThrow(BadRequestException);
  });

  it('blocks admin self-delete with the Laravel conflict message', async () => {
    const service = new AdminsService(
      {} as never,
      { findOne: async () => ({ id: '1' }) } as never,
      {} as never,
      {} as never,
    );
    await expect(service.remove('1', {
      principalType: 'admin',
      principalId: '1',
    } as never)).rejects.toBeInstanceOf(ConflictException);
  });

  it('blocks admin self-deactivate with the Laravel error payload', async () => {
    const service = new AdminsService(
      {} as never,
      {} as never,
      {} as never,
      {} as never,
    );
    await expect(service.changeActive('1', 'false', {
      principalType: 'admin',
      principalId: '1',
    } as never)).resolves.toEqual({
      type: 'error',
      text: 'You cannot deactivate your own account.',
    });
  });
});
