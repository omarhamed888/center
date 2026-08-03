/**
 * Bounded offset pagination for Nest CRUD list endpoints that return arrays.
 * Aligns MAX with authorization-admin-query roles MAX_LIMIT (200).
 * Default equals max so existing DataTables/bridge callers stay within one page
 * while lists are never unbounded.
 */
export const CRUD_LIST_DEFAULT_LIMIT = 200;
export const CRUD_LIST_MAX_LIMIT = 200;

export type CrudListPageInput = {
  page?: number;
  limit?: number;
  /** Alias accepted by report-style clients. */
  per_page?: number;
};

export type CrudListPage = {
  page: number;
  limit: number;
  skip: number;
  take: number;
};

function truncPositive(value: unknown, fallback: number): number {
  const n = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.trunc(n);
}

export function boundCrudListLimit(limit?: number): number {
  if (limit === undefined) return CRUD_LIST_DEFAULT_LIMIT;
  return Math.min(CRUD_LIST_MAX_LIMIT, Math.max(1, truncPositive(limit, CRUD_LIST_DEFAULT_LIMIT)));
}

export function boundCrudListPage(page?: number): number {
  if (page === undefined) return 1;
  return Math.max(1, truncPositive(page, 1));
}

export function resolveCrudListPage(input: CrudListPageInput = {}): CrudListPage {
  const limit = boundCrudListLimit(input.limit ?? input.per_page);
  const page = boundCrudListPage(input.page);
  return { page, limit, skip: (page - 1) * limit, take: limit };
}

/** Apply skip/take to a TypeORM SelectQueryBuilder-like object. */
export function applyCrudListPage<T extends { skip(n: number): T; take(n: number): T }>(
  qb: T,
  input: CrudListPageInput = {},
): { qb: T; page: CrudListPage } {
  const page = resolveCrudListPage(input);
  return { qb: qb.skip(page.skip).take(page.take), page };
}
