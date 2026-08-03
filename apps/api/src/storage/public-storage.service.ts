import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { randomUUID } from 'crypto';
import { createReadStream } from 'fs';
import {
  mkdir,
  readdir,
  realpath,
  rename,
  rmdir,
  stat,
  unlink,
  writeFile,
} from 'fs/promises';
import { basename, dirname, isAbsolute, relative, resolve, sep } from 'path';

export const MAX_PUBLIC_UPLOAD_BYTES = 10 * 1024 * 1024;

export interface PublicStorageUpload {
  buffer: Buffer;
  originalname: string;
  mimetype: string;
  size: number;
}

export interface StoredPublicFile {
  relativePath: string;
  filename: string;
  contentType: string;
  size: number;
}

export interface ReadablePublicFile extends StoredPublicFile {
  stream: ReturnType<typeof createReadStream>;
}

interface AllowedFileType {
  extensions: readonly string[];
  contentType: string;
  matches: (buffer: Buffer) => boolean;
}

const startsWith = (signature: readonly number[]) => (buffer: Buffer): boolean => (
  buffer.length >= signature.length
  && signature.every((byte, index) => buffer[index] === byte)
);

const EXAM_FILE_TYPES: readonly AllowedFileType[] = [
  {
    extensions: ['jpg', 'jpeg'],
    contentType: 'image/jpeg',
    matches: startsWith([0xff, 0xd8, 0xff]),
  },
  {
    extensions: ['png'],
    contentType: 'image/png',
    matches: startsWith([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  },
  {
    extensions: ['pdf'],
    contentType: 'application/pdf',
    matches: (buffer) => buffer.subarray(0, 5).toString('ascii') === '%PDF-',
  },
  {
    extensions: ['doc'],
    contentType: 'application/msword',
    matches: startsWith([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]),
  },
  {
    extensions: ['docx'],
    contentType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    matches: (buffer) => startsWith([0x50, 0x4b])(buffer)
      && buffer.includes(Buffer.from('[Content_Types].xml'))
      && buffer.includes(Buffer.from('word/')),
  },
];

const MANAGED_FILE_TYPES: readonly AllowedFileType[] = [
  ...EXAM_FILE_TYPES,
  { extensions: ['gif'], contentType: 'image/gif', matches: (buffer) => ['GIF87a', 'GIF89a'].includes(buffer.subarray(0, 6).toString('ascii')) },
  { extensions: ['webp'], contentType: 'image/webp', matches: (buffer) => buffer.subarray(0, 4).toString('ascii') === 'RIFF' && buffer.subarray(8, 12).toString('ascii') === 'WEBP' },
  { extensions: ['bmp'], contentType: 'image/bmp', matches: (buffer) => buffer.subarray(0, 2).toString('ascii') === 'BM' },
  { extensions: ['ico'], contentType: 'image/x-icon', matches: startsWith([0x00, 0x00, 0x01, 0x00]) },
  { extensions: ['xls'], contentType: 'application/vnd.ms-excel', matches: startsWith([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]) },
  { extensions: ['ppt'], contentType: 'application/vnd.ms-powerpoint', matches: startsWith([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]) },
  {
    extensions: ['xlsx'],
    contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    matches: (buffer) => startsWith([0x50, 0x4b])(buffer)
      && buffer.includes(Buffer.from('[Content_Types].xml'))
      && buffer.includes(Buffer.from('xl/')),
  },
  {
    extensions: ['pptx'],
    contentType: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    matches: (buffer) => startsWith([0x50, 0x4b])(buffer)
      && buffer.includes(Buffer.from('[Content_Types].xml'))
      && buffer.includes(Buffer.from('ppt/')),
  },
  {
    extensions: ['txt'],
    contentType: 'text/plain; charset=utf-8',
    matches: (buffer) => isSafeUtf8Text(buffer),
  },
  {
    extensions: ['csv'],
    contentType: 'text/csv; charset=utf-8',
    matches: (buffer) => isSafeUtf8Text(buffer),
  },
  { extensions: ['mp4'], contentType: 'video/mp4', matches: (buffer) => buffer.subarray(4, 8).toString('ascii') === 'ftyp' },
  { extensions: ['webm'], contentType: 'video/webm', matches: startsWith([0x1a, 0x45, 0xdf, 0xa3]) },
  {
    extensions: ['mp3'],
    contentType: 'audio/mpeg',
    matches: (buffer) => buffer.subarray(0, 3).toString('ascii') === 'ID3'
      || (buffer.length >= 2 && buffer[0] === 0xff && (buffer[1] & 0xe0) === 0xe0),
  },
];

function isSafeUtf8Text(buffer: Buffer): boolean {
  if (buffer.includes(0)) return false;
  try {
    new TextDecoder('utf-8', { fatal: true }).decode(buffer);
    return true;
  } catch {
    return false;
  }
}

function extensionOf(filename: string): string {
  const safeName = basename(filename.replace(/\\/g, '/'));
  const dot = safeName.lastIndexOf('.');
  return dot > 0 ? safeName.slice(dot + 1).toLowerCase() : '';
}

function examFileType(file: PublicStorageUpload): { extension: string; contentType: string } {
  return allowedFileType(file, EXAM_FILE_TYPES, 'file must be a valid jpeg, png, pdf, doc, or docx file.');
}

function managedFileType(file: PublicStorageUpload): { extension: string; contentType: string } {
  return allowedFileType(file, MANAGED_FILE_TYPES, 'file type or content is not allowed.');
}

function allowedFileType(
  file: PublicStorageUpload,
  allowedTypes: readonly AllowedFileType[],
  invalidMessage: string,
): { extension: string; contentType: string } {
  if (!Buffer.isBuffer(file.buffer) || file.buffer.length === 0 || file.size !== file.buffer.length) {
    throw new BadRequestException('file is invalid.');
  }
  if (file.buffer.length > MAX_PUBLIC_UPLOAD_BYTES) {
    throw new BadRequestException('file exceeds the 10 MB limit.');
  }
  const extension = extensionOf(file.originalname);
  const type = allowedTypes.find((candidate) => (
    candidate.extensions.includes(extension) && candidate.matches(file.buffer)
  ));
  if (!type) {
    throw new BadRequestException(invalidMessage);
  }
  return { extension, contentType: type.contentType };
}

@Injectable()
export class PublicStorageService {
  readonly root: string;

  constructor(config: ConfigService) {
    const configured = config.get<string>('NEST_PUBLIC_STORAGE_ROOT') ?? '../../storage/app/public';
    this.root = resolve(process.cwd(), configured);
  }

  async storeExamFile(file: PublicStorageUpload): Promise<StoredPublicFile> {
    const detected = examFileType(file);
    const directory = await this.secureDirectory('exams');
    const filename = `${randomUUID()}.${detected.extension}`;
    const absolutePath = resolve(directory, filename);
    this.assertContained(directory, absolutePath, false);
    await writeFile(absolutePath, file.buffer, { flag: 'wx', mode: 0o640 });
    return {
      relativePath: `exams/${filename}`,
      filename,
      contentType: detected.contentType,
      size: file.buffer.length,
    };
  }

  async readExamFile(relativePath: string): Promise<ReadablePublicFile> {
    const normalized = this.normalizeRelativePath(relativePath, 'exams');
    const absolutePath = await this.secureExistingFile(normalized);
    const info = await stat(absolutePath);
    const extension = extensionOf(normalized);
    const type = EXAM_FILE_TYPES.find((candidate) => candidate.extensions.includes(extension));
    if (!type) throw new NotFoundException('File not found.');
    return {
      relativePath: normalized,
      filename: basename(normalized),
      contentType: type.contentType,
      size: info.size,
      stream: createReadStream(absolutePath),
    };
  }

  async removeExamFile(relativePath: string | null | undefined): Promise<boolean> {
    if (!relativePath) return false;
    try {
      const normalized = this.normalizeRelativePath(relativePath, 'exams');
      const absolutePath = await this.secureExistingFile(normalized);
      await unlink(absolutePath);
      return true;
    } catch (error) {
      if (error instanceof NotFoundException) return false;
      throw error;
    }
  }

  async removeExamFileBestEffort(relativePath: string | null | undefined): Promise<void> {
    try {
      await this.removeExamFile(relativePath);
    } catch {
      // The database mutation is authoritative. Failed cleanup remains visible to file-manager/audit tooling.
    }
  }

  async list(path = '') {
    const normalized = this.normalizeManagedPath(path, true);
    const absolutePath = normalized === ''
      ? await this.secureRoot()
      : await this.secureExistingPath(normalized, 'directory');
    const entries = await readdir(absolutePath, { withFileTypes: true });
    const visible = [];
    for (const entry of entries) {
      if (!this.validSegment(entry.name) || entry.isSymbolicLink()) continue;
      const entryPath = normalized ? `${normalized}/${entry.name}` : entry.name;
      const entryAbsolute = await this.secureExistingPath(entryPath, entry.isDirectory() ? 'directory' : 'file');
      const info = await stat(entryAbsolute);
      visible.push({
        name: entry.name,
        path: entryPath,
        type: entry.isDirectory() ? 'directory' : 'file',
        size: entry.isFile() ? info.size : null,
        modified_at: info.mtime.toISOString(),
        content_type: entry.isFile() ? this.contentTypeForPath(entryPath) : null,
      });
    }
    visible.sort((left, right) => (
      left.type === right.type
        ? left.name.localeCompare(right.name)
        : left.type === 'directory' ? -1 : 1
    ));
    return { path: normalized, entries: visible };
  }

  async createDirectory(path: string) {
    const normalized = this.normalizeManagedPath(path, false);
    const parentPath = dirname(normalized).replace(/\\/g, '/');
    const parent = parentPath === '.' ? await this.secureRoot() : await this.secureExistingPath(parentPath, 'directory');
    const target = resolve(parent, basename(normalized));
    this.assertContained(await realpath(this.root), target, false);
    try {
      await mkdir(target, { mode: 0o750 });
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'EEXIST') throw new ConflictException('Path already exists.');
      throw error;
    }
    return { path: normalized, type: 'directory' as const };
  }

  async storeManagedFile(directoryPath: string, file: PublicStorageUpload): Promise<StoredPublicFile> {
    const detected = managedFileType(file);
    const normalizedDirectory = this.normalizeManagedPath(directoryPath, true);
    const directory = normalizedDirectory === ''
      ? await this.secureRoot()
      : await this.secureExistingPath(normalizedDirectory, 'directory');
    const filename = this.normalizeUploadName(file.originalname, detected.extension);
    const absolutePath = resolve(directory, filename);
    this.assertContained(await realpath(this.root), absolutePath, false);
    try {
      await writeFile(absolutePath, file.buffer, { flag: 'wx', mode: 0o640 });
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'EEXIST') throw new ConflictException('Path already exists.');
      throw error;
    }
    const relativePath = normalizedDirectory ? `${normalizedDirectory}/${filename}` : filename;
    return { relativePath, filename, contentType: detected.contentType, size: file.buffer.length };
  }

  async readManagedFile(path: string): Promise<ReadablePublicFile> {
    const normalized = this.normalizeManagedPath(path, false);
    const absolutePath = await this.secureExistingPath(normalized, 'file');
    const info = await stat(absolutePath);
    return {
      relativePath: normalized,
      filename: basename(normalized),
      contentType: this.contentTypeForPath(normalized),
      size: info.size,
      stream: createReadStream(absolutePath),
    };
  }

  async move(sourcePath: string, targetPath: string) {
    const source = this.normalizeManagedPath(sourcePath, false);
    const target = this.normalizeManagedPath(targetPath, false);
    if (source === target || target.startsWith(`${source}/`)) {
      throw new BadRequestException('Invalid move target.');
    }
    const sourceAbsolute = await this.secureExistingPath(source);
    const targetParentPath = dirname(target).replace(/\\/g, '/');
    const targetParent = targetParentPath === '.'
      ? await this.secureRoot()
      : await this.secureExistingPath(targetParentPath, 'directory');
    const targetAbsolute = resolve(targetParent, basename(target));
    this.assertContained(await realpath(this.root), targetAbsolute, false);
    try {
      await stat(targetAbsolute);
      throw new ConflictException('Path already exists.');
    } catch (error) {
      if (error instanceof ConflictException) throw error;
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
    }
    await rename(sourceAbsolute, targetAbsolute);
    return { source_path: source, path: target };
  }

  async removeManagedPath(path: string): Promise<void> {
    const normalized = this.normalizeManagedPath(path, false);
    const absolutePath = await this.secureExistingPath(normalized);
    const info = await stat(absolutePath);
    try {
      if (info.isDirectory()) await rmdir(absolutePath);
      else await unlink(absolutePath);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOTEMPTY') {
        throw new ConflictException('Directory must be empty.');
      }
      throw error;
    }
  }

  private async secureRoot(): Promise<string> {
    await mkdir(this.root, { recursive: true, mode: 0o750 });
    return realpath(this.root);
  }

  private async secureDirectory(relativePath: string): Promise<string> {
    await mkdir(this.root, { recursive: true, mode: 0o750 });
    const rootReal = await realpath(this.root);
    const directory = resolve(rootReal, relativePath);
    this.assertContained(rootReal, directory, true);
    await mkdir(directory, { recursive: true, mode: 0o750 });
    const directoryReal = await realpath(directory);
    this.assertContained(rootReal, directoryReal, true);
    return directoryReal;
  }

  private async secureExistingFile(relativePath: string): Promise<string> {
    return this.secureExistingPath(relativePath, 'file');
  }

  private async secureExistingPath(
    relativePath: string,
    expected?: 'file' | 'directory',
  ): Promise<string> {
    try {
      const rootReal = await this.secureRoot();
      const candidate = resolve(rootReal, ...relativePath.split('/'));
      this.assertContained(rootReal, candidate, false);
      const candidateReal = await realpath(candidate);
      this.assertContained(rootReal, candidateReal, false);
      const info = await stat(candidateReal);
      if (expected === 'file' && !info.isFile()) throw new NotFoundException('File not found.');
      if (expected === 'directory' && !info.isDirectory()) throw new NotFoundException('Directory not found.');
      return candidateReal;
    } catch (error) {
      if (error instanceof BadRequestException || error instanceof NotFoundException) throw error;
      throw new NotFoundException('File not found.');
    }
  }

  private normalizeManagedPath(value: string | null | undefined, allowRoot: boolean): string {
    const normalized = String(value ?? '').trim().replace(/\\/g, '/').replace(/^\.\//, '');
    if (allowRoot && normalized === '') return '';
    if (!normalized || normalized.includes('\0') || normalized.startsWith('/') || isAbsolute(normalized) || normalized.length > 1024) {
      throw new BadRequestException('Invalid storage path.');
    }
    const segments = normalized.split('/');
    if (segments.length > 16 || segments.some((segment) => !this.validSegment(segment))) {
      throw new BadRequestException('Invalid storage path.');
    }
    return segments.join('/');
  }

  private validSegment(segment: string): boolean {
    return Boolean(segment)
      && segment !== '.'
      && segment !== '..'
      && !segment.startsWith('.')
      && !/[\x00-\x1f<>:"|?*]/.test(segment)
      && !/[. ]$/.test(segment)
      && segment.length <= 255;
  }

  private normalizeUploadName(originalName: string, extension: string): string {
    const filename = basename(String(originalName).replace(/\\/g, '/'));
    if (!this.validSegment(filename) || extensionOf(filename) !== extension) {
      throw new BadRequestException('Invalid file name.');
    }
    return filename;
  }

  private contentTypeForPath(path: string): string {
    const extension = extensionOf(path);
    return MANAGED_FILE_TYPES.find((candidate) => candidate.extensions.includes(extension))?.contentType
      ?? 'application/octet-stream';
  }

  private normalizeRelativePath(value: string, requiredDirectory: string): string {
    const normalized = String(value).trim().replace(/\\/g, '/');
    if (!normalized || normalized.includes('\0') || normalized.startsWith('/') || isAbsolute(normalized)) {
      throw new BadRequestException('Invalid storage path.');
    }
    const segments = normalized.split('/');
    if (segments.some((segment) => !segment || segment === '.' || segment === '..' || segment.includes(':'))) {
      throw new BadRequestException('Invalid storage path.');
    }
    if (segments[0] !== requiredDirectory || segments.length !== 2) {
      throw new BadRequestException('Invalid storage path.');
    }
    return segments.join('/');
  }

  private assertContained(root: string, candidate: string, allowRoot: boolean): void {
    const delta = relative(root, candidate);
    const outside = delta === '..' || delta.startsWith(`..${sep}`) || isAbsolute(delta);
    if (outside || (!allowRoot && delta === '')) throw new BadRequestException('Invalid storage path.');
  }
}

export function attachmentDisposition(filename: string): string {
  const fallback = basename(filename).replace(/[^\x20-\x7e]|["\\]/g, '_') || 'download';
  const encoded = encodeURIComponent(basename(filename)).replace(/'/g, '%27');
  return `attachment; filename="${fallback}"; filename*=UTF-8''${encoded}`;
}
