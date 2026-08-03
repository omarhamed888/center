import type { PrincipalType } from '../../authorization/domain/authorization.types';

/**
 * Spatie morph `model_type` values used by this codebase for
 * `model_has_roles` / `model_has_permissions`.
 *
 * Unknown morph types must remain unmapped so dry-run blocks.
 */
export const SPATIE_MORPH_PRINCIPAL_CATALOG: Readonly<Record<string, {
  readonly guardName: PrincipalType;
  readonly principalType: PrincipalType;
  readonly table: 'admins' | 'teachers' | 'students';
}>> = {
  'Modules\\AdminRoleAuthModule\\Models\\Admin': {
    guardName: 'admin',
    principalType: 'admin',
    table: 'admins',
  },
  'App\\Models\\Teacher': {
    guardName: 'teacher',
    principalType: 'teacher',
    table: 'teachers',
  },
  'App\\Models\\Student': {
    guardName: 'student',
    principalType: 'student',
    table: 'students',
  },
};

export function resolveSpatieMorphPrincipal(
  modelType: string,
): { guardName: PrincipalType; principalType: PrincipalType; table: 'admins' | 'teachers' | 'students' } | null {
  return SPATIE_MORPH_PRINCIPAL_CATALOG[modelType] ?? null;
}
