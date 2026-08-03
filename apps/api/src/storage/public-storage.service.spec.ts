import { ConfigService } from '@nestjs/config';
import { mkdir, mkdtemp, rm, symlink, writeFile } from 'fs/promises';
import { tmpdir } from 'os';
import { join } from 'path';
import { attachmentDisposition, PublicStorageService } from './public-storage.service';

describe('PublicStorageService', () => {
  let root: string;
  let service: PublicStorageService;

  beforeEach(async () => {
    root = await mkdtemp(join(tmpdir(), 'courses-public-storage-'));
    service = new PublicStorageService({
      get: jest.fn().mockReturnValue(root),
    } as unknown as ConfigService);
  });

  afterEach(async () => {
    await rm(root, { recursive: true, force: true });
  });

  it('stores and reads a signature-verified exam PDF under a random name', async () => {
    const buffer = Buffer.from('%PDF-1.7\nfixture');
    const stored = await service.storeExamFile({
      buffer, size: buffer.length, originalname: 'Exam Paper.pdf', mimetype: 'application/pdf',
    });
    expect(stored.relativePath).toMatch(/^exams\/[0-9a-f-]+\.pdf$/);
    const readable = await service.readExamFile(stored.relativePath);
    expect(readable.contentType).toBe('application/pdf');
    expect(readable.size).toBe(buffer.length);
    readable.stream.destroy();
    await expect(service.removeExamFile(stored.relativePath)).resolves.toBe(true);
    await expect(service.readExamFile(stored.relativePath)).rejects.toThrow('File not found');
  });

  it('rejects extension spoofing and path traversal', async () => {
    const buffer = Buffer.from('<?php echo 1;');
    await expect(service.storeExamFile({
      buffer, size: buffer.length, originalname: 'paper.pdf', mimetype: 'application/pdf',
    })).rejects.toThrow('valid jpeg, png, pdf, doc, or docx');
    await expect(service.readExamFile('../secret.pdf')).rejects.toThrow('Invalid storage path');
    await expect(service.readExamFile('exams/../../secret.pdf')).rejects.toThrow('Invalid storage path');
  });

  (process.platform === 'win32' ? it.skip : it)('rejects symlinks that resolve outside the configured root', async () => {
    const outside = await mkdtemp(join(tmpdir(), 'courses-public-outside-'));
    try {
      await writeFile(join(outside, 'secret.pdf'), '%PDF-secret');
      await mkdir(join(root, 'exams'));
      await symlink(join(outside, 'secret.pdf'), join(root, 'exams', 'escape.pdf'));
      await expect(service.readExamFile('exams/escape.pdf')).rejects.toThrow('Invalid storage path');
    } finally {
      await rm(outside, { recursive: true, force: true });
    }
  });

  it('builds injection-safe download disposition', () => {
    expect(attachmentDisposition('evil"\r\nX-Test: yes.pdf')).not.toContain('\r\n');
    expect(attachmentDisposition('exam.pdf')).toContain('filename="exam.pdf"');
  });

  it('supports bounded file-manager create/upload/list/move/download/delete operations', async () => {
    await expect(service.createDirectory('reports')).resolves.toEqual({
      path: 'reports', type: 'directory',
    });
    const buffer = Buffer.from('%PDF-1.7\nmanaged fixture');
    await expect(service.storeManagedFile('reports', {
      buffer, size: buffer.length, originalname: 'grades.pdf', mimetype: 'application/pdf',
    })).resolves.toEqual(expect.objectContaining({
      relativePath: 'reports/grades.pdf', contentType: 'application/pdf',
    }));
    await expect(service.list('reports')).resolves.toEqual(expect.objectContaining({
      entries: [expect.objectContaining({ name: 'grades.pdf', type: 'file' })],
    }));
    await expect(service.move('reports/grades.pdf', 'reports/final.pdf')).resolves.toEqual({
      source_path: 'reports/grades.pdf', path: 'reports/final.pdf',
    });
    const readable = await service.readManagedFile('reports/final.pdf');
    expect(readable.size).toBe(buffer.length);
    readable.stream.destroy();
    await service.removeManagedPath('reports/final.pdf');
    await service.removeManagedPath('reports');
    await expect(service.list()).resolves.toEqual(expect.objectContaining({ entries: [] }));
  });

  it('refuses executable uploads, overwrite, traversal, and non-empty directory deletion', async () => {
    await service.createDirectory('safe');
    const pdf = Buffer.from('%PDF-1.7\nfixture');
    await service.storeManagedFile('safe', {
      buffer: pdf, size: pdf.length, originalname: 'one.pdf', mimetype: 'application/pdf',
    });
    await expect(service.storeManagedFile('safe', {
      buffer: pdf, size: pdf.length, originalname: 'one.pdf', mimetype: 'application/pdf',
    })).rejects.toThrow('already exists');
    const php = Buffer.from('<?php echo 1;');
    await expect(service.storeManagedFile('safe', {
      buffer: php, size: php.length, originalname: 'shell.php', mimetype: 'application/x-php',
    })).rejects.toThrow('not allowed');
    await expect(service.list('../')).rejects.toThrow('Invalid storage path');
    await expect(service.move('safe', 'safe/nested')).rejects.toThrow('Invalid move target');
    await expect(service.removeManagedPath('safe')).rejects.toThrow('empty');
  });
});
