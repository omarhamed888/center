import { BadRequestException } from '@nestjs/common';
import { GroupTransactionsService } from './group-transactions.service';

describe('GroupTransactionsService helpers', () => {
  it('computes discounted as amount - paid only for payment_status_id 2', () => {
    const service = Object.create(GroupTransactionsService.prototype) as GroupTransactionsService;
    expect(service.createDiscounted('2', 100, 40)).toBe(60);
    expect(service.createDiscounted('1', 100, 40)).toBe(0);
    expect(service.createDiscounted('4', 100, 100)).toBe(0);
  });

  it('rejects duplicate student_id values on upsert payload', () => {
    const service = Object.create(GroupTransactionsService.prototype) as GroupTransactionsService;
    expect(() => service.assertDistinctStudents(['1', '1'])).toThrow(BadRequestException);
    expect(() => service.assertDistinctStudents(['1', '2'])).not.toThrow();
  });
});
