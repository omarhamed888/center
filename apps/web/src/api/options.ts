import { listResource, type NamedRow } from '../api/crud';
import { listStudents, listTeachers } from '../api/people';
import { apiFetch } from '../api/client';
import type { OptionsKey } from '../modules/catalog';

export type Option = { value: string; label: string };

function asOptions(rows: NamedRow[], labelKeys: string[] = ['name', 'code']): Option[] {
  return rows.map((row) => {
    const label =
      labelKeys.map((k) => row[k]).find((v) => v !== undefined && v !== null && String(v).trim()) ??
      row.id;
    return { value: String(row.id), label: String(label) };
  });
}

const cache = new Map<string, Promise<Option[]>>();

async function load(key: OptionsKey): Promise<Option[]> {
  const cached = cache.get(key);
  if (cached) return cached;

  const promise = (async () => {
    switch (key) {
      case 'departments':
        return asOptions(await listResource('/settings/departments', { limit: 200 }));
      case 'academicYears':
        return asOptions(await listResource('/settings/academic-years', { limit: 200 }));
      case 'studyClasses':
        return asOptions(await listResource('/settings/study-classes', { limit: 200 }));
      case 'classrooms':
        return asOptions(await listResource('/settings/classrooms', { limit: 200 }));
      case 'subjects':
        return asOptions(await listResource('/settings/subjects', { limit: 200 }));
      case 'types':
        return asOptions(await listResource('/settings/types', { limit: 200 }));
      case 'paymentStatuses':
        return asOptions(await listResource('/settings/payment-statuses', { limit: 200 }));
      case 'studentPaymentStatuses':
        return apiFetch<Option[]>('/people/students/options/payment-statuses');
      case 'expenseTypes':
        return asOptions(await listResource('/settings/expense-types', { limit: 200 }));
      case 'gradeSettings':
        return asOptions(await listResource('/settings/grades', { limit: 200 }));
      case 'homeworkStatuses':
        return asOptions(await listResource('/settings/homework-statuses', { limit: 200 }));
      case 'behaviors':
        return asOptions(await listResource('/settings/behaviors', { limit: 200 }));
      case 'dailyStudies':
        return asOptions(await listResource('/settings/daily-studies', { limit: 200 }));
      case 'groups':
        return asOptions(await listResource('/groups/groups', { limit: 200 }));
      case 'teachers': {
        const rows = await listTeachers({ limit: 200 });
        return rows.map((r) => ({ value: r.id, label: `${r.name} (${r.user_name})` }));
      }
      case 'students': {
        const rows = await listStudents({ limit: 200 });
        return rows.map((r) => ({
          value: r.id,
          label: `${r.name}${r.code ? ` · ${r.code}` : ''}`,
        }));
      }
      case 'adminRoles':
        return apiFetch<Option[]>('/people/admins/options/roles');
      case 'teacherRoles':
        return apiFetch<Option[]>('/people/teachers/options/roles');
      case 'studentRoles':
        return apiFetch<Option[]>('/people/students/options/roles');
      default:
        return [];
    }
  })();

  cache.set(key, promise);
  return promise;
}

export function clearOptionsCache(): void {
  cache.clear();
}

export async function loadOptions(key: OptionsKey): Promise<Option[]> {
  try {
    return await load(key);
  } catch {
    cache.delete(key);
    return [];
  }
}

export async function loadAllOptions(keys: OptionsKey[]): Promise<Record<OptionsKey, Option[]>> {
  const entries = await Promise.all(
    keys.map(async (key) => [key, await loadOptions(key)] as const),
  );
  return Object.fromEntries(entries) as Record<OptionsKey, Option[]>;
}
