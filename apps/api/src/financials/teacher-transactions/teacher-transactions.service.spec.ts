import { TeacherTransactionsService } from './teacher-transactions.service';

describe('TeacherTransactionsService helpers', () => {
  it('computes total as amount - discounted + bonus', () => {
    const service = Object.create(TeacherTransactionsService.prototype) as TeacherTransactionsService;
    expect(service.computeTotal(100, 20, 5)).toBe(85);
    expect(service.computeTotal(100, 0, 0)).toBe(100);
    expect(service.computeTotal(50, 10, 10)).toBe(50);
  });
});
