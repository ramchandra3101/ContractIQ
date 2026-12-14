import { Storage } from '@google-cloud/storage';
import { Module } from '@nestjs/common';
import { DocumentsController } from './documents.controller.js';
import { DocumentsService } from './documents.service.js';

@Module({
  controllers: [DocumentsController],
  providers: [
    DocumentsService,
    { provide: Storage, useFactory: () => new Storage() },
  ],
})
export class DocumentsModule {}
