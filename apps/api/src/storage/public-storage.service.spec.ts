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
});
