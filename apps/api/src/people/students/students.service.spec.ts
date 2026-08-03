import { BadRequestException, ConflictException } from '@nestjs/common';
import { hashLaravelPassword, StudentsService } from './students.service';

describe('StudentsService helpers', () => {
  it('hashes passwords as Laravel-compatible $2y$ bcrypt', async () => {
    const hash = await hashLaravelPassword('123456789');
    expect(hash.startsWith('$2y$12$')).toBe(true);
    expect(hash).toHaveLength(60);
  });

  it('rejects mismatched password confirmation before persistence', async () => {
    const service = Object.create(StudentsService.prototype) as StudentsService;
    expect(() => (service as unknown as {
      assertPasswordConfirmation: (password?: string | null, confirmation?: string | null) => void;
    }).assertPasswordConfirmation('secret123', 'other')).toThrow(BadRequestException);
  });

  it('blocks student self-delete with the Laravel conflict message', async () => {
    const service = new StudentsService(
      {} as never,
      { findOne: async () => ({ id: '22' }) } as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
    );
    await expect(service.remove('22', {
      principalType: 'student',
      principalId: '22',
    } as never)).rejects.toBeInstanceOf(ConflictException);
  });

  it('blocks student self-deactivate with the Laravel error payload', async () => {
    const service = new StudentsService(
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
    );
    await expect(service.changeActive('22', 'false', {
      principalType: 'student',
      principalId: '22',
    } as never)).resolves.toEqual({
      type: 'error',
      text: 'You cannot deactivate your own account.',
    });
  });
});
