import { apiFetch } from './client';
import type { CrudListQuery, Department } from './types';

export function listDepartments(query?: CrudListQuery) {
  return apiFetch<Department[]>('/settings/departments', { query });
}

export function createDepartment(name: string) {
  return apiFetch<Department>('/settings/departments', {
    method: 'POST',
    body: { name },
  });
}

export function changeDepartmentActive(id: string, value: boolean) {
  return apiFetch<{ type: 'success' | 'error'; text: string }>(
    '/settings/departments/change-active',
    {
      method: 'POST',
      body: { id, value: value ? 'true' : 'false' },
    },
  );
}
