import { randomUUID } from 'node:crypto';
import { Storage } from '@google-cloud/storage';
import {
  BadRequestException,
  Injectable,
  ServiceUnavailableException,
  UnsupportedMediaTypeException,
} from '@nestjs/common';

@Injectable()
export class DocumentsService {
  constructor(private readonly storage: Storage) {}

  async upload(pdf?: Buffer) {
    if (!pdf) throw new BadRequestException('Attach a PDF in the file field.');
    if (pdf.subarray(0, 5).toString('latin1') !== '%PDF-') {
      throw new UnsupportedMediaTypeException('Only PDF files are accepted.');
    }

    const bucketName = process.env.GCS_BUCKET?.trim();
    if (!bucketName) {
      throw new ServiceUnavailableException(
        'Document storage is not configured.',
      );
    }

    const documentId = randomUUID();
    const object = this.storage
      .bucket(bucketName)
      .file(`documents/${documentId}/original.pdf`);
    try {
      await object.save(pdf, {
        contentType: 'application/pdf',
        resumable: false,
        preconditionOpts: { ifGenerationMatch: 0 },
      });
    } catch {
      throw new ServiceUnavailableException(
        'Could not save the document. Try again.',
      );
    }

    return { documentId, status: 'uploaded' } as const;
  }
}
