import { BadRequestException } from '@nestjs/common';
import { StudentTransactionsService } from './student-transactions.service';

describe('StudentTransactionsService helpers', () => {
  it('computes discounted as amount - paid only for payment_status_id 2', () => {
    const service = Object.create(StudentTransactionsService.prototype) as StudentTransactionsService;
    expect(service.createDiscounted('2', 100, 40)).toBe(60);
    expect(service.createDiscounted('1', 100, 40)).toBe(0);
    expect(service.createDiscounted('4', 100, 100)).toBe(0);
  });

  it('rejects duplicate billing months on create payload', () => {
    const service = Object.create(StudentTransactionsService.prototype) as StudentTransactionsService;
    expect(() => service.assertDistinctBillingMonths(['2026-01', '2026-01'])).toThrow(BadRequestException);
    expect(() => service.assertDistinctBillingMonths(['2026-01', '2026-02'])).not.toThrow();
  });
});
