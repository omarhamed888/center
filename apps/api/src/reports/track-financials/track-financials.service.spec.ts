import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import {
  TRACK_FINANCIALS_TYPE_LABELS,
  TrackFinancialsService,
} from './track-financials.service';
import { TrackFinancialsQueryDto } from './dto/track-financials.dto';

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

  it('strips secret keys from audit value blobs before report exposure', () => {
    expect(service.parseAuditValues(JSON.stringify({
      paid: 10,
      password: 'never',
      access_token: 'never',
      mail_password: 'never',
      api_key: 'never',
      payment_status_id: 2,
    }))).toEqual({
      paid: 10,
      payment_status_id: 2,
    });
    expect(service.stripSecretAuditKeys({
      value: 5,
      remember_token: 'x',
      nested_secret_field: 'y',
    })).toEqual({ value: 5 });
  });

  it('normalizes report filters with Laravel defaults', () => {
    expect(service.normalizeFilters({})).toEqual({
      academic_year_id: null,
      start_date: null,
      end_date: null,
      auditable_type: 'all',
      event: 'all',
      order_by: 'ASC',
      page: 1,
      per_page: 15,
    });
    expect(service.normalizeFilters({
      academic_year_id: '3',
      from_date: '2096-01-01',
      to_date: '2096-01-31',
      auditable_type: 'App\\Models\\Finance',
      event: 'created',
      order_by: 'DESC',
      page: 2,
      per_page: 10,
    })).toEqual({
      academic_year_id: '3',
      start_date: '2096-01-01',
      end_date: '2096-01-31',
      auditable_type: 'App\\Models\\Finance',
      event: 'created',
      order_by: 'DESC',
      page: 2,
      per_page: 10,
    });
  });

  it('accepts the filter names sent by the React report page', async () => {
    const query = plainToInstance(TrackFinancialsQueryDto, {
      page: '1',
      per_page: '50',
      academic_year_id: '3',
      from_date: '2026-08-06',
      to_date: '2026-08-23',
    });
    expect(await validate(query, { whitelist: true, forbidNonWhitelisted: true })).toHaveLength(0);
    expect(query.page).toBe(1);
    expect(query.per_page).toBe(50);
  });

  it('exposes Laravel auditable type labels', () => {
    expect(TRACK_FINANCIALS_TYPE_LABELS['App\\Models\\StudentTransactionDetail'])
      .toBe('Student Transactions');
    expect(TRACK_FINANCIALS_TYPE_LABELS['App\\Models\\TeacherTransactionDetail'])
      .toBe('Teacher Transactions');
    expect(TRACK_FINANCIALS_TYPE_LABELS['App\\Models\\Finance']).toBe('Finances');
  });
});
