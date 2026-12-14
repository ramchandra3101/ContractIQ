import {
  Controller,
  Post,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-fastify/multipart';
import {
  ApiBody,
  ApiConsumes,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { DocumentsService } from './documents.service.js';

const MAX_PDF_BYTES = 10 * 1024 * 1024;

@ApiTags('Uploads')
@Controller('uploads')
export class DocumentsController {
  constructor(private readonly documents: DocumentsService) {}

  @Post()
  @ApiOperation({ summary: 'Upload a contract PDF to Google Cloud Storage' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    required: true,
    schema: {
      type: 'object',
      required: ['file'],
      properties: {
        file: {
          type: 'string',
          format: 'binary',
          description: 'PDF up to 10 MiB.',
        },
      },
    },
  })
  @ApiResponse({
    status: 201,
    description: 'The PDF was saved to Google Cloud Storage.',
    schema: {
      type: 'object',
      required: ['documentId', 'status'],
      properties: {
        documentId: { type: 'string', format: 'uuid' },
        status: { type: 'string', enum: ['uploaded'] },
      },
    },
  })
  @ApiResponse({
    status: 400,
    description: 'The upload is missing or invalid.',
  })
  @ApiResponse({ status: 413, description: 'The PDF exceeds 10 MiB.' })
  @ApiResponse({ status: 415, description: 'The file is not a PDF.' })
  @ApiResponse({ status: 503, description: 'Document storage is unavailable.' })
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: MAX_PDF_BYTES, files: 1, fields: 0 },
    }),
  )
  upload(@UploadedFile() file?: { buffer: Buffer }) {
    return this.documents.upload(file?.buffer);
  }
}
