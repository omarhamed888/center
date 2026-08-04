import { apiFetch } from './client';
import type { CrudListQuery, PersonListItem } from './types';

export function listAdmins(query?: CrudListQuery) {
  return apiFetch<PersonListItem[]>('/people/admins', { query });
}

export function listTeachers(query?: CrudListQuery) {
  return apiFetch<PersonListItem[]>('/people/teachers', { query });
}

export function listStudents(query?: CrudListQuery) {
  return apiFetch<PersonListItem[]>('/people/students', { query });
}
