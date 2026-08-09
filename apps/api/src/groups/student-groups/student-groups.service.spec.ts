import { StudentGroupsService } from './student-groups.service';

describe('StudentGroupsService helpers', () => {
  it('computes remain as student_number minus enrolled count', () => {
    const service = Object.create(StudentGroupsService.prototype) as StudentGroupsService;
    expect(service.computeRemain(25, 10)).toBe(15);
    expect(service.computeRemain(5, 5)).toBe(0);
    expect(service.computeRemain(3, 5)).toBe(-2);
  });

  it('treats re-adding the same student to the same group and year as a safe no-op', async () => {
    const transaction = jest.fn();
    const group = {
      id: '10',
      academicYearId: '3',
      studentNumber: 20,
      translations: [{ locale: 'ar', name: 'Group 10' }],
    };
    const studentQuery = {
      where: jest.fn().mockReturnThis(),
      getMany: jest.fn().mockResolvedValue([{ id: '7', name: 'Student 7', code: 'S7' }]),
    };
    const service = new StudentGroupsService(
      { transaction } as never,
      { find: jest.fn().mockResolvedValue([{ studentId: '7', groupId: '10', academicYearId: '3' }]) } as never,
      { findOne: jest.fn().mockResolvedValue(group) } as never,
      { createQueryBuilder: jest.fn().mockReturnValue(studentQuery) } as never,
      { findOne: jest.fn().mockResolvedValue({ id: '3' }) } as never,
    );

    await expect(service.create({
      group_id: '10',
      academic_year_id: '3',
      student_ids: ['7'],
    })).resolves.toMatchObject({
      id: '10',
      student_ids: ['7'],
      student_group_count: 1,
    });
    expect(transaction).not.toHaveBeenCalled();
  });
});
