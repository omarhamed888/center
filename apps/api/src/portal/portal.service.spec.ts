import { ForbiddenException } from '@nestjs/common';
import { PortalService } from './portal.service';

describe('PortalService', () => {
  const teachers = { findOne: jest.fn() };
  const students = { findOne: jest.fn() };
  const notifications = {
    createQueryBuilder: jest.fn(),
  };
  const source = { query: jest.fn() };

  const service = new PortalService(
    source as any,
    teachers as any,
    students as any,
    notifications as any,
  );

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('rejects teacher summary for non-teachers', async () => {
    await expect(
      service.teacherSummary({
        principalType: 'student',
        principalId: '1',
      } as any),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('rejects student summary for non-students', async () => {
    await expect(
      service.studentSummary({
        principalType: 'teacher',
        principalId: '1',
      } as any),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('returns admin me without profile', async () => {
    await expect(
      service.me({ principalType: 'admin', principalId: '1' } as any),
    ).resolves.toEqual({
      principal: { type: 'admin', id: '1' },
      profile: null,
    });
  });
});
