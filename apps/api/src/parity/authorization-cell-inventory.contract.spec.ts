import { readFileSync, readdirSync } from 'fs';
import { join } from 'path';

type NestApiSurface = {
  area: string;
  path: string;
  cells?: string[];
};

type ApiParityDocument = {
  nestApiSurfaces?: {
    surfaces?: NestApiSurface[];
  };
};

type ControllerCell = {
  file: string;
  resourceKey: string;
  actionKey: string;
  permissionKey: string;
};

const apiRoot = join(__dirname, '..', '..');
const repoRoot = join(apiRoot, '..', '..');
const parityPath = join(repoRoot, 'API_PARITY.json');
const srcRoot = join(apiRoot, 'src');

const CELL_DECORATOR_RE = /@AuthorizationCell\(\s*['`]([^'`]+)['`]\s*,\s*['`]([^'`]+)['`]\s*\)/g;
const CONTROLLER_USES_CELL_GUARD_RE = /AuthorizationCellGuard/;
const CONTROLLER_USES_SESSION_GUARD_RE = /AuthSessionGuard/;

function walkFiles(dir: string, suffix: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walkFiles(full, suffix));
    else if (entry.isFile() && entry.name.endsWith(suffix)) out.push(full);
  }
  return out;
}

/** Expand Phase 7 nestApiSurfaces cell patterns like `settings.departments:view|create` or `authorization.*`. */
function expandCatalogPatterns(patterns: readonly string[]): { exact: Set<string>; wildcards: RegExp[] } {
  const exact = new Set<string>();
  const wildcards: RegExp[] = [];
  for (const pattern of patterns) {
    if (pattern.endsWith('.*')) {
      const prefix = pattern.slice(0, -1); // keep trailing '.'
      wildcards.push(new RegExp(`^${prefix.replace(/\./g, '\\.')}[^:]+:[^:]+$`));
      continue;
    }
    const colon = pattern.indexOf(':');
    if (colon < 0) {
      exact.add(pattern);
      continue;
    }
    const resourceKey = pattern.slice(0, colon);
    const actions = pattern.slice(colon + 1).split('|').filter(Boolean);
    for (const actionKey of actions) {
      exact.add(`${resourceKey}:${actionKey}`);
    }
  }
  return { exact, wildcards };
}

function collectControllerCells(): ControllerCell[] {
  const cells: ControllerCell[] = [];
  for (const file of walkFiles(srcRoot, '.controller.ts')) {
    const source = readFileSync(file, 'utf8');
    for (const match of source.matchAll(CELL_DECORATOR_RE)) {
      const resourceKey = match[1];
      const actionKey = match[2];
      cells.push({
        file: file.replace(/\\/g, '/'),
        resourceKey,
        actionKey,
        permissionKey: `${resourceKey}:${actionKey}`,
      });
    }
  }
  return cells;
}

describe('Phase 7 authorization cell inventory (static)', () => {
  const parity = JSON.parse(readFileSync(parityPath, 'utf8')) as ApiParityDocument;
  const surfaces = parity.nestApiSurfaces?.surfaces ?? [];
  const catalogPatterns = surfaces.flatMap((surface) => surface.cells ?? []);
  const { exact, wildcards } = expandCatalogPatterns(catalogPatterns);
  const controllerCells = collectControllerCells();
  const controllers = walkFiles(srcRoot, '.controller.ts');

  it('loads Phase 7 nestApiSurfaces cell catalog patterns', () => {
    expect(catalogPatterns.length).toBeGreaterThan(0);
    expect(exact.size + wildcards.length).toBeGreaterThan(0);
  });

  it('finds AuthorizationCell metadata on Nest controllers', () => {
    expect(controllerCells.length).toBeGreaterThan(0);
  });

  it('keeps every controller AuthorizationCell inside known Phase 7 catalog patterns', () => {
    const unknown: string[] = [];
    for (const cell of controllerCells) {
      const known =
        exact.has(cell.permissionKey) ||
        wildcards.some((pattern) => pattern.test(cell.permissionKey));
      if (!known) {
        unknown.push(`${cell.permissionKey} (${cell.file})`);
      }
    }
    expect(unknown).toEqual([]);
  });

  it('covers representative Nest surface families in controller cells', () => {
    const prefixes = [
      'authorization.',
      'settings.',
      'people.',
      'groups.',
      'exams.',
      'financials.',
      'reports.',
      'integrations.',
    ];
    const keys = new Set(controllerCells.map((cell) => cell.permissionKey));
    for (const prefix of prefixes) {
      expect([...keys].some((key) => key.startsWith(prefix))).toBe(true);
    }
  });

  it('pairs AuthorizationCellGuard with AuthSessionGuard on guarded controllers', () => {
    const missingSession: string[] = [];
    for (const file of controllers) {
      const source = readFileSync(file, 'utf8');
      if (!CONTROLLER_USES_CELL_GUARD_RE.test(source)) continue;
      if (!CONTROLLER_USES_SESSION_GUARD_RE.test(source)) {
        missingSession.push(file.replace(/\\/g, '/'));
      }
    }
    expect(missingSession).toEqual([]);
  });
});
