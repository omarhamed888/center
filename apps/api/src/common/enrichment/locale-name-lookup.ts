import type { DataSource } from 'typeorm';

/**
 * Bounded locale translation name lookup for Phase 8 list enrichment.
 * Table/FK pairs are allowlisted — never interpolate caller-controlled identifiers.
 */
const TRANSLATION_LOOKUPS = {
  department: { table: 'department_translations', fk: 'department_id' },
  study_class: { table: 'study_class_translations', fk: 'study_class_id' },
  classroom: { table: 'classroom_translations', fk: 'classroom_id' },
  subject: { table: 'subject_translations', fk: 'subject_id' },
  group: { table: 'group_translations', fk: 'group_id' },
} as const;

export type TranslationLookupKey = keyof typeof TRANSLATION_LOOKUPS;

function uniqueIds(ids: Iterable<string | null | undefined>): string[] {
  return [...new Set([...ids].map((id) => (id == null ? '' : String(id).trim())).filter((id) => id !== ''))];
}

export async function loadLocaleNames(
  source: DataSource,
  key: TranslationLookupKey,
  ids: Iterable<string | null | undefined>,
  locale: string,
): Promise<Map<string, string>> {
  const unique = uniqueIds(ids);
  const map = new Map<string, string>();
  if (!unique.length) return map;

  const { table, fk } = TRANSLATION_LOOKUPS[key];
  const placeholders = unique.map(() => '?').join(',');
  const rows = await source.query(
    `SELECT \`${fk}\` AS id, name FROM \`${table}\` WHERE \`${fk}\` IN (${placeholders}) AND locale = ?`,
    [...unique, locale],
  ) as Array<{ id: string | number; name: string | null }>;

  for (const row of rows) {
    const id = String(row.id);
    if (!map.has(id) && row.name != null && String(row.name).trim() !== '') {
      map.set(id, String(row.name));
    }
  }
  return map;
}

export async function loadTeacherNames(
  source: DataSource,
  ids: Iterable<string | null | undefined>,
): Promise<Map<string, string>> {
  const unique = uniqueIds(ids);
  const map = new Map<string, string>();
  if (!unique.length) return map;

  const placeholders = unique.map(() => '?').join(',');
  const rows = await source.query(
    `SELECT id, name FROM teachers WHERE id IN (${placeholders}) AND deleted_at IS NULL`,
    unique,
  ) as Array<{ id: string | number; name: string | null }>;

  for (const row of rows) {
    const id = String(row.id);
    if (!map.has(id) && row.name != null && String(row.name).trim() !== '') {
      map.set(id, String(row.name));
    }
  }
  return map;
}

/** Group FK snapshot used to enrich schedule list rows. */
export type GroupFkSnapshot = {
  studyClassId: string | null;
  classroomId: string | null;
  academicYearId: string | null;
};

export async function loadGroupFkSnapshots(
  source: DataSource,
  ids: Iterable<string | null | undefined>,
): Promise<Map<string, GroupFkSnapshot>> {
  const unique = uniqueIds(ids);
  const map = new Map<string, GroupFkSnapshot>();
  if (!unique.length) return map;

  const placeholders = unique.map(() => '?').join(',');
  const rows = await source.query(
    `SELECT id, study_class_id, classroom_id, academic_year_id
     FROM \`groups\` WHERE id IN (${placeholders}) AND deleted_at IS NULL`,
    unique,
  ) as Array<{
    id: string | number;
    study_class_id: string | number | null;
    classroom_id: string | number | null;
    academic_year_id: string | number | null;
  }>;

  for (const row of rows) {
    map.set(String(row.id), {
      studyClassId: row.study_class_id == null ? null : String(row.study_class_id),
      classroomId: row.classroom_id == null ? null : String(row.classroom_id),
      academicYearId: row.academic_year_id == null ? null : String(row.academic_year_id),
    });
  }
  return map;
}

/**
 * Resolve teacher display names for (group_id, subject_id) pairs using the group's academic year
 * (Laravel GroupSchedule::getTeacherNameAttribute parity).
 */
export async function loadScheduleTeacherNames(
  source: DataSource,
  pairs: Array<{ groupId: string; subjectId: string }>,
): Promise<Map<string, string>> {
  const map = new Map<string, string>();
  const uniquePairs = [...new Map(
    pairs
      .filter((p) => p.groupId && p.subjectId)
      .map((p) => [`${p.groupId}:${p.subjectId}`, p] as const),
  ).values()];
  if (!uniquePairs.length) return map;

  const groupIds = [...new Set(uniquePairs.map((p) => p.groupId))];
  const subjectIds = [...new Set(uniquePairs.map((p) => p.subjectId))];
  const groupPh = groupIds.map(() => '?').join(',');
  const subjectPh = subjectIds.map(() => '?').join(',');

  const rows = await source.query(
    `SELECT gts.group_id AS group_id, gts.subject_id AS subject_id, t.name AS teacher_name
     FROM group_teacher_subjects gts
     INNER JOIN \`groups\` g
       ON g.id = gts.group_id AND g.deleted_at IS NULL
      AND gts.academic_year_id <=> g.academic_year_id
     INNER JOIN teachers t
       ON t.id = gts.teacher_id AND t.deleted_at IS NULL
     WHERE gts.group_id IN (${groupPh}) AND gts.subject_id IN (${subjectPh})`,
    [...groupIds, ...subjectIds],
  ) as Array<{
    group_id: string | number;
    subject_id: string | number;
    teacher_name: string | null;
  }>;

  for (const row of rows) {
    const key = `${String(row.group_id)}:${String(row.subject_id)}`;
    if (!map.has(key) && row.teacher_name != null && String(row.teacher_name).trim() !== '') {
      map.set(key, String(row.teacher_name));
    }
  }
  return map;
}
