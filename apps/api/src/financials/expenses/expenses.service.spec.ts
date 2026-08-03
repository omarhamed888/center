import { ExpensesService } from './expenses.service';

describe('ExpensesService helpers', () => {
  it('formats decimal values to two places', () => {
    const service = Object.create(ExpensesService.prototype) as ExpensesService;
    expect(service.formatValue(10)).toBe('10.00');
    expect(service.formatValue(10.5)).toBe('10.50');
    expect(service.formatValue(0)).toBe('0.00');
  });

  it('formats UTC today as Y-m-d', () => {
    const service = Object.create(ExpensesService.prototype) as ExpensesService;
    expect(service.todayDateString(new Date(Date.UTC(2026, 7, 3)))).toBe('2026-08-03');
  });
});
