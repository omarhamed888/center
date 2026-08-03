import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, isAbsolute, join, normalize, relative, resolve, sep } from 'node:path';

export type ValidationReportTargetRoot = 'storage' | 'tmp';

export interface WriteValidationReportOptions {
  /** apps/api root (defaults to process.cwd() when run from apps/api). */
  readonly apiRoot?: string;
  /** Target root under apps/api — only `storage` or `tmp`. */
  readonly targetRoot?: ValidationReportTargetRoot;
  /** Relative path under the target root (default backfill/). */
  readonly relativeDir?: string;
  readonly fileName: string;
  readonly report: unknown;
}

export interface WriteValidationReportResult {
  readonly absolutePath: string;
  readonly relativeToApiRoot: string;
  readonly bytesWritten: number;
  readonly catalogMutated: false;
  readonly authzRowsWritten: 0;
}

const ALLOWED_ROOTS = new Set<ValidationReportTargetRoot>(['storage', 'tmp']);

function assertSafeRelativeSegments(relativePath: string): void {
  const normalized = normalize(relativePath).replace(/\\/g, '/');
  if (
    normalized === '..'
    || normalized.startsWith('../')
    || normalized.includes('/../')
    || normalized.startsWith('/')
    || isAbsolute(normalized)
  ) {
    throw new Error(`Refusing path traversal in validation report path: ${relativePath}`);
  }
  if (normalized.includes('\0')) {
    throw new Error('Refusing NUL byte in validation report path.');
  }
}

/**
 * Writes a Phase 9 validation report JSON under apps/api/storage or apps/api/tmp only.
 * Never writes authz catalog rows. Caller must gitignore these directories.
 */
export function writeAuthorizationBackfillValidationReport(
  options: WriteValidationReportOptions,
): WriteValidationReportResult {
  const apiRoot = resolve(options.apiRoot ?? process.cwd());
  const targetRoot = options.targetRoot ?? 'storage';
  if (!ALLOWED_ROOTS.has(targetRoot)) {
    throw new Error(`Validation report targetRoot must be storage|tmp, got: ${String(targetRoot)}`);
  }

  const relativeDir = (options.relativeDir ?? 'backfill').replace(/^[/\\]+/, '');
  assertSafeRelativeSegments(relativeDir);
  assertSafeRelativeSegments(options.fileName);
  if (options.fileName.includes('/') || options.fileName.includes('\\')) {
    throw new Error('fileName must be a bare file name without directories.');
  }
  if (!options.fileName.endsWith('.json')) {
    throw new Error('Validation report fileName must end with .json.');
  }

  const allowedRoot = resolve(apiRoot, targetRoot);
  const absolutePath = resolve(allowedRoot, relativeDir, options.fileName);
  const relativeToApiRoot = relative(apiRoot, absolutePath);
  if (relativeToApiRoot.startsWith('..') || isAbsolute(relativeToApiRoot)) {
    throw new Error('Refusing to write validation report outside apps/api.');
  }
  if (!normalize(absolutePath).startsWith(normalize(allowedRoot + sep))) {
    throw new Error(`Refusing validation report path outside ${targetRoot}/.`);
  }

  mkdirSync(dirname(absolutePath), { recursive: true });
  const payload = `${JSON.stringify(options.report, null, 2)}\n`;
  writeFileSync(absolutePath, payload, { encoding: 'utf8', flag: 'w' });

  return {
    absolutePath,
    relativeToApiRoot: relativeToApiRoot.split(sep).join('/'),
    bytesWritten: Buffer.byteLength(payload, 'utf8'),
    catalogMutated: false,
    authzRowsWritten: 0,
  };
}

export function defaultValidationReportFileName(sourceFingerprint: string, stamp = new Date()): string {
  const iso = stamp.toISOString().replace(/[:.]/g, '-');
  const short = sourceFingerprint.slice(0, 12) || 'nofingerprint';
  return `phase9-backfill-dry-run-${iso}-${short}.json`;
}

/** Resolves apps/api root from a script running under apps/api/scripts. */
export function resolveAppsApiRootFromScript(scriptDirname = __dirname): string {
  return join(scriptDirname, '..');
}
