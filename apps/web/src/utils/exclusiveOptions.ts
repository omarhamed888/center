import type { Option } from '../api/options';

/** Options excluding ids selected elsewhere, while keeping the current row's value. */
export function exclusiveOptions(
  all: Option[],
  selectedIds: Array<string | null | undefined>,
  currentId: string | null | undefined,
): Option[] {
  const selected = new Set(
    selectedIds
      .map((id) => (id == null || String(id).trim() === '' ? null : String(id)))
      .filter((id): id is string => id != null),
  );
  const current =
    currentId == null || String(currentId).trim() === '' ? null : String(currentId);
  return all.filter((opt) => !selected.has(opt.value) || opt.value === current);
}
