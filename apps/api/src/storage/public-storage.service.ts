import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { randomUUID } from 'crypto';
import { createReadStream } from 'fs';
import { mkdir, realpath, stat, unlink, writeFile } from 'fs/promises';
import { basename, isAbsolute, relative, resolve, sep } from 'path';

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

interface ExamFileType {
  extensions: readonly string[];
  contentType: string;
  matches: (buffer: Buffer) => boolean;
}

const startsWith = (signature: readonly number[]) => (buffer: Buffer): boolean => (
  buffer.length >= signature.length
  && signature.every((byte, index) => buffer[index] === byte)
);

const EXAM_FILE_TYPES: readonly ExamFileType[] = [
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

function extensionOf(filename: string): string {
  const safeName = basename(filename.replace(/\\/g, '/'));
  const dot = safeName.lastIndexOf('.');
  return dot > 0 ? safeName.slice(dot + 1).toLowerCase() : '';
}

function examFileType(file: PublicStorageUpload): { extension: string; contentType: string } {
  if (!Buffer.isBuffer(file.buffer) || file.buffer.length === 0 || file.size !== file.buffer.length) {
    throw new BadRequestException('file is invalid.');
  }
  if (file.buffer.length > MAX_PUBLIC_UPLOAD_BYTES) {
    throw new BadRequestException('file exceeds the 10 MB limit.');
  }
  const extension = extensionOf(file.originalname);
  const type = EXAM_FILE_TYPES.find((candidate) => (
    candidate.extensions.includes(extension) && candidate.matches(file.buffer)
  ));
  if (!type) {
    throw new BadRequestException('file must be a valid jpeg, png, pdf, doc, or docx file.');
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
    try {
      await mkdir(this.root, { recursive: true, mode: 0o750 });
      const rootReal = await realpath(this.root);
      const candidate = resolve(rootReal, ...relativePath.split('/'));
      this.assertContained(rootReal, candidate, false);
      const candidateReal = await realpath(candidate);
      this.assertContained(rootReal, candidateReal, false);
      const info = await stat(candidateReal);
      if (!info.isFile()) throw new NotFoundException('File not found.');
      return candidateReal;
    } catch (error) {
      if (error instanceof BadRequestException || error instanceof NotFoundException) throw error;
      throw new NotFoundException('File not found.');
    }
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
