import { Global, Module } from '@nestjs/common';
import { PdfDocumentService } from './pdf-document.service';

@Global()
@Module({
  providers: [PdfDocumentService],
  exports: [PdfDocumentService],
})
export class PdfDocumentModule {}
