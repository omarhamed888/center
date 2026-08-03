import { StreamableFile } from '@nestjs/common';
import { attachmentDisposition } from '../storage/public-storage.service';

export function pdfResponse(buffer: Buffer, filename: string): StreamableFile {
  return new StreamableFile(buffer, {
    type: 'application/pdf',
    disposition: attachmentDisposition(filename),
    length: buffer.length,
  });
}
