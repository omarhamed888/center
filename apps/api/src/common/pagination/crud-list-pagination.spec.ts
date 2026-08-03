import {
  boundCrudListLimit,
  boundCrudListPage,
  CRUD_LIST_DEFAULT_LIMIT,
  CRUD_LIST_MAX_LIMIT,
  resolveCrudListPage,
} from './crud-list-pagination';

describe('crud-list-pagination', () => {
  it('defaults to MAX_LIMIT-aligned page size', () => {
    expect(CRUD_LIST_DEFAULT_LIMIT).toBe(200);
    expect(CRUD_LIST_MAX_LIMIT).toBe(200);
    expect(resolveCrudListPage()).toEqual({ page: 1, limit: 200, skip: 0, take: 200 });
  });

  it('clamps limit to [1, MAX] and accepts per_page alias', () => {
    expect(boundCrudListLimit(0)).toBe(1);
    expect(boundCrudListLimit(999)).toBe(CRUD_LIST_MAX_LIMIT);
    expect(resolveCrudListPage({ per_page: 25, page: 3 })).toEqual({
      page: 3,
      limit: 25,
      skip: 50,
      take: 25,
    });
  });

  it('bounds page to at least 1', () => {
    expect(boundCrudListPage(0)).toBe(1);
    expect(boundCrudListPage(-4)).toBe(1);
    expect(boundCrudListPage(2)).toBe(2);
  });
});
