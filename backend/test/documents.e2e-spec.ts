import { Storage } from '@google-cloud/storage';
import type { INestApplication } from '@nestjs/common';
import { FastifyAdapter } from '@nestjs/platform-fastify';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { vi } from 'vitest';
import { AppModule } from '../src/app.module.js';

describe('POST /uploads', () => {
  const bucketName = 'contractiq-test';
  const bucket = vi.fn();
  const file = vi.fn();
  const save = vi.fn();
  const pdf = Buffer.from('%PDF-1.7\n');
  let app: INestApplication<App>;

  beforeAll(async () => {
    const module = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(Storage)
      .useValue({ bucket })
      .compile();
    const adapter = new FastifyAdapter();
    app = module.createNestApplication(adapter);
    await app.init();
    await adapter.getInstance().ready();
  });

  beforeEach(() => {
    vi.stubEnv('GCS_BUCKET', bucketName);
    bucket.mockReturnValue({ file });
    file.mockReturnValue({ save });
    save.mockResolvedValue(undefined);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.clearAllMocks();
  });

  afterAll(async () => {
    await app?.close();
  });

  it('saves the original bytes under the returned document ID', async () => {
    const response = await request(app.getHttpServer())
      .post('/uploads')
      .attach('file', pdf, 'sample.pdf')
      .expect(201);
    const body = response.body as { documentId: string; status: string };
    expect(body.documentId).toMatch(
      /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/,
    );
    expect(body.status).toBe('uploaded');
    expect(bucket).toHaveBeenCalledWith(bucketName);
    expect(file).toHaveBeenCalledWith(
      `documents/${body.documentId}/original.pdf`,
    );
    expect(save).toHaveBeenCalledWith(pdf, {
      contentType: 'application/pdf',
      resumable: false,
      preconditionOpts: { ifGenerationMatch: 0 },
    });
  });

  it('requires the file field', async () => {
    await request(app.getHttpServer()).post('/uploads').expect(400);
    expect(save).not.toHaveBeenCalled();
  });

  it('rejects text disguised as a PDF', async () => {
    await request(app.getHttpServer())
      .post('/uploads')
      .attach('file', Buffer.from('plain text'), 'sample.pdf')
      .expect(415);
    expect(save).not.toHaveBeenCalled();
  });

  it('rejects a file one byte over 10 MiB', async () => {
    const oversized = Buffer.alloc(10 * 1024 * 1024 + 1);
    pdf.copy(oversized);
    await request(app.getHttpServer())
      .post('/uploads')
      .attach('file', oversized, 'sample.pdf')
      .expect(413);
    expect(save).not.toHaveBeenCalled();
  });

  it('accepts a file of exactly 10 MiB', async () => {
    const atLimit = Buffer.alloc(10 * 1024 * 1024);
    pdf.copy(atLimit);
    await request(app.getHttpServer())
      .post('/uploads')
      .attach('file', atLimit, 'sample.pdf')
      .expect(201);
    expect(save).toHaveBeenCalledOnce();
  });

  it('returns 503 when Cloud Storage rejects the upload', async () => {
    save.mockRejectedValueOnce(new Error('Storage error'));
    await request(app.getHttpServer())
      .post('/uploads')
      .attach('file', pdf, 'sample.pdf')
      .expect(503);
  });
});
