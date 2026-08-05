import { apiFetch } from './client';
import type { CrudListQuery } from './types';

export type NamedRow = {
  id: string;
  name?: string;
  active?: boolean;
  locale?: string;
  [key: string]: unknown;
};

export function listResource<T = NamedRow>(apiPath: string, query?: CrudListQuery) {
  return apiFetch<T[]>(apiPath, { query: { limit: 100, ...query } });
}

export function createResource<T = NamedRow>(apiPath: string, body: Record<string, unknown>) {
  return apiFetch<T>(apiPath, { method: 'POST', body });
}

export function updateResource<T = NamedRow>(
  apiPath: string,
  id: string,
  body: Record<string, unknown>,
) {
  return apiFetch<T>(`${apiPath}/${id}`, { method: 'PUT', body });
}

export function deleteResource(apiPath: string, id: string) {
  return apiFetch<void>(`${apiPath}/${id}`, { method: 'DELETE' });
}

export function changeResourceActive(apiPath: string, id: string, value: boolean) {
  return apiFetch<{ type: 'success' | 'error'; text: string }>(`${apiPath}/change-active`, {
    method: 'POST',
    body: { id, value: value ? 'true' : 'false' },
  });
}
