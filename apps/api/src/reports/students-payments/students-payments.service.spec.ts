import {
  StudentsPaymentsService,
  YEAR_MONTHS,
} from './students-payments.service';

describe('StudentsPaymentsService helpers', () => {
  const service = Object.create(StudentsPaymentsService.prototype) as StudentsPaymentsService;

  it('normalizes report filters with Livewire defaults', () => {
    expect(service.normalizeFilters({})).toEqual({
      start_date: null,
      end_date: null,
      academic_year_id: null,
      group_id: null,
      payment_status_id: 'all',
      name: null,
      page: 1,
      per_page: 10,
    });
    expect(service.normalizeFilters({
      start_date: '2096-01-01',
      end_date: '2096-01-31',
      academic_year_id: '12',
      group_id: '34',
      payment_status_id: '2',
      name: '  Ali  ',
      page: 2,
      per_page: 25,
    })).toEqual({
      start_date: '2096-01-01',
      end_date: '2096-01-31',
      academic_year_id: '12',
      group_id: '34',
      payment_status_id: '2',
      name: 'Ali',
      page: 2,
      per_page: 25,
    });
  });

  it('maps billing_month to YEAR_MONTHS names', () => {
    expect(YEAR_MONTHS[0]).toBe('January');
    expect(service.billingMonthName('2096-03')).toBe('March');
    expect(service.billingMonthName('2096-12')).toBe('December');
    expect(service.billingMonthName(null)).toBeNull();
    expect(service.billingMonthName('bad')).toBeNull();
  });
});
