import { StudentGroupsService } from './student-groups.service';

describe('StudentGroupsService helpers', () => {
  it('computes remain as student_number minus enrolled count', () => {
    const service = Object.create(StudentGroupsService.prototype) as StudentGroupsService;
    expect(service.computeRemain(25, 10)).toBe(15);
    expect(service.computeRemain(5, 5)).toBe(0);
    expect(service.computeRemain(3, 5)).toBe(-2);
  });
});
