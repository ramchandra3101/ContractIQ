import { NestFactory } from '@nestjs/core';
import {
  FastifyAdapter,
  type NestFastifyApplication,
} from '@nestjs/platform-fastify';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module.js';

async function bootstrap() {
  const port = process.env.PORT ?? 3000;
  const app = await NestFactory.create<NestFastifyApplication>(
    AppModule,
    new FastifyAdapter(),
  );
  const openApi = new DocumentBuilder()
    .setTitle('ContractIQ API')
    .setDescription('Check the API and upload contract PDFs.')
    .setVersion('0.0.1');
  if (process.env.NODE_ENV !== 'production') {
    openApi.addServer(`http://localhost:${port}`, 'Local development');
  }
  const config = openApi.build();
  SwaggerModule.setup(
    'docs',
    app,
    () => SwaggerModule.createDocument(app, config),
    {
      jsonDocumentUrl: '/openapi.json',
    },
  );

  await app.listen(port);
}
await bootstrap();
