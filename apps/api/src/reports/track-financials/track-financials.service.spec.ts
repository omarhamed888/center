import {
  TRACK_FINANCIALS_TYPE_LABELS,
  TrackFinancialsService,
} from './track-financials.service';

describe('TrackFinancialsService helpers', () => {
  const service = Object.create(TrackFinancialsService.prototype) as TrackFinancialsService;

  it('parses OwenIt JSON audit value blobs', () => {
    expect(service.parseAuditValues(null)).toEqual({});
    expect(service.parseAuditValues('')).toEqual({});
    expect(service.parseAuditValues('not-json')).toEqual({});
    expect(service.parseAuditValues('{"paid":10,"payment_status_id":2}')).toEqual({
      paid: 10,
      payment_status_id: 2,
    });
  });

  it('normalizes report filters with Laravel defaults', () => {
    expect(service.normalizeFilters({})).toEqual({
      start_date: null,
      end_date: null,
      auditable_type: 'all',
      event: 'all',
      order_by: 'ASC',
      page: 1,
      per_page: 15,
    });
    expect(service.normalizeFilters({
      start_date: '2096-01-01',
      end_date: '2096-01-31',
      auditable_type: 'App\\Models\\Finance',
      event: 'created',
      order_by: 'DESC',
      page: 2,
      per_page: 10,
    })).toEqual({
      start_date: '2096-01-01',
      end_date: '2096-01-31',
      auditable_type: 'App\\Models\\Finance',
      event: 'created',
      order_by: 'DESC',
      page: 2,
      per_page: 10,
    });
  });

  it('exposes Laravel auditable type labels', () => {
    expect(TRACK_FINANCIALS_TYPE_LABELS['App\\Models\\StudentTransactionDetail'])
      .toBe('Student Transactions');
    expect(TRACK_FINANCIALS_TYPE_LABELS['App\\Models\\TeacherTransactionDetail'])
      .toBe('Teacher Transactions');
    expect(TRACK_FINANCIALS_TYPE_LABELS['App\\Models\\Finance']).toBe('Finances');
  });
});
