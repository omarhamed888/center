import 'reflect-metadata';
import { INestApplication, RequestMethod, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import helmet from 'helmet';
import { AppModule } from './app.module';
import { HttpExceptionFilter } from './common/filters/http-exception.filter';
import { parseCorsOrigins } from './config/env.validation';
import { StructuredLogger } from './observability/structured-logger.service';

export async function createApplication(): Promise<INestApplication> {
  const app = await NestFactory.create(AppModule, { bufferLogs: true });
  const logger = app.get(StructuredLogger); const config = app.get(ConfigService);
  app.useLogger(logger); app.use(helmet());
  app.enableCors({ origin: parseCorsOrigins(config.getOrThrow<string>('NEST_CORS_ORIGINS')), credentials: true });
  app.setGlobalPrefix('api/v1', { exclude: [{ path: 'health/{*path}', method: RequestMethod.ALL }, { path: 'health', method: RequestMethod.ALL }] });
  app.useGlobalPipes(new ValidationPipe({ transform: true, whitelist: true, forbidNonWhitelisted: true, transformOptions: { enableImplicitConversion: false } }));
  app.useGlobalFilters(new HttpExceptionFilter(logger));
  return app;
}

export async function bootstrap(): Promise<void> {
  const app = await createApplication(); const config = app.get(ConfigService); const logger = app.get(StructuredLogger);
  const port = config.getOrThrow<number>('NEST_API_PORT');
  await app.listen(port, '127.0.0.1');
  logger.log({ event: 'api_started', port, databaseEnabled: config.getOrThrow<boolean>('NEST_DB_ENABLED') }, 'Bootstrap');
}

if (require.main === module) void bootstrap();
