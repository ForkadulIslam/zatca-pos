import { StandardSchemaValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { loadEnvFile } from 'node:process';
import { AppModule } from './app.module.js';

try {
  loadEnvFile();
} catch {
  // .env is optional; the defaults below are enough to run locally.
}

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  app.setGlobalPrefix('api');
  app.useGlobalPipes(new StandardSchemaValidationPipe());

  app.enableCors({
    origin: (process.env.CORS_ORIGIN ??
      'http://localhost:3000,http://localhost:3001,http://127.0.0.1:3000,http://127.0.0.1:3001')
      .split(',')
      .map((origin) => origin.trim()),
  });

  await app.listen(Number(process.env.PORT ?? 3000));
}

await bootstrap();
