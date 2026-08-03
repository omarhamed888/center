import { existsSync, readFileSync, readdirSync } from 'fs';
import { join } from 'path';

type NestApiSurface = {
  phase: string;
  area: string;
  path: string;
  flag: string;
  cells?: string[];
  methods?: string[];
};

type ApiParityDocument = {
  nestApiSurfaces?: {
    globalPrefix?: string;
    surfaces?: NestApiSurface[];
  };
};

const apiRoot = join(__dirname, '..', '..');
const repoRoot = join(apiRoot, '..', '..');
const parityPath = join(repoRoot, 'API_PARITY.json');
const srcRoot = join(apiRoot, 'src');

function walkFiles(dir: string, suffix: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walkFiles(full, suffix));
    else if (entry.isFile() && entry.name.endsWith(suffix)) out.push(full);
  }
  return out;
}

function collectControllerBases(): Set<string> {
  const bases = new Set<string>();
  const controllerPattern = /@Controller\(\s*['`]([^'`]+)['`]\s*\)/g;
  for (const file of walkFiles(srcRoot, '.controller.ts')) {
    const source = readFileSync(file, 'utf8');
    for (const match of source.matchAll(controllerPattern)) {
      bases.add(match[1]);
    }
  }
  return bases;
}

function surfaceHasController(surfacePath: string, controllers: Set<string>): boolean {
  if (controllers.has(surfacePath)) return true;
  for (const base of controllers) {
    if (base === surfacePath || base.startsWith(`${surfacePath}/`)) return true;
  }
  return false;
}

describe('API_PARITY nestApiSurfaces contract (static)', () => {
  const parity = JSON.parse(readFileSync(parityPath, 'utf8')) as ApiParityDocument;
  const surfaces = parity.nestApiSurfaces?.surfaces ?? [];
  const controllers = collectControllerBases();

  it('declares nestApiSurfaces with /api/v1 global prefix', () => {
    expect(parity.nestApiSurfaces).toBeDefined();
    expect(parity.nestApiSurfaces?.globalPrefix).toBe('/api/v1');
    expect(surfaces.length).toBeGreaterThan(0);
  });

  it('maps every HTTP nestApiSurface path to a Nest @Controller base', () => {
    const missing: string[] = [];
    for (const surface of surfaces) {
      if (surface.path === '(CLI only)') continue;
      if (!surfaceHasController(surface.path, controllers)) {
        missing.push(`${surface.area}:${surface.path}`);
      }
    }
    expect(missing).toEqual([]);
  });

  it('keeps CLI-only Phase 7.8 command entrypoints on disk', () => {
    const cli = surfaces.find((surface) => surface.path === '(CLI only)');
    expect(cli).toBeDefined();
    const expectedScripts = [
      'create-sessions.ts',
      'create-student-payments.ts',
      'create-teacher-payments.ts',
      'promote-students.ts',
    ];
    for (const script of expectedScripts) {
      expect(existsSync(join(apiRoot, 'scripts', script))).toBe(true);
    }
  });
});
