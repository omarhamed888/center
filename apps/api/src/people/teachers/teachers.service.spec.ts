import { BadRequestException, ConflictException } from '@nestjs/common';
import { hashLaravelPassword, TeachersService } from './teachers.service';

describe('TeachersService helpers', () => {
  it('hashes passwords as Laravel-compatible $2y$ bcrypt', async () => {
    const hash = await hashLaravelPassword('123456789');
    expect(hash.startsWith('$2y$12$')).toBe(true);
    expect(hash).toHaveLength(60);
  });

  it('rejects mismatched password confirmation before persistence', async () => {
    const service = Object.create(TeachersService.prototype) as TeachersService;
    expect(() => (service as unknown as {
      assertPasswordConfirmation: (password?: string | null, confirmation?: string | null) => void;
    }).assertPasswordConfirmation('secret123', 'other')).toThrow(BadRequestException);
  });

  it('blocks teacher self-delete with the Laravel conflict message', async () => {
    const service = new TeachersService(
      {} as never,
      { findOne: async () => ({ id: '11' }) } as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
    );
    await expect(service.remove('11', {
      principalType: 'teacher',
      principalId: '11',
    } as never)).rejects.toBeInstanceOf(ConflictException);
  });

  it('blocks teacher self-deactivate with the Laravel error payload', async () => {
    const service = new TeachersService(
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
    );
    await expect(service.changeActive('11', 'false', {
      principalType: 'teacher',
      principalId: '11',
    } as never)).resolves.toEqual({
      type: 'error',
      text: 'You cannot deactivate your own account.',
    });
  });
});
