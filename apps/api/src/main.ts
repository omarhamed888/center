import 'reflect-metadata';
import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import helmet from 'helmet';
import { AppModule } from './app.module';
import { HttpExceptionFilter } from './common/filters/http-exception.filter';
import { StructuredLogger } from './observability/structured-logger.service';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule, { bufferLogs: true });
  const logger = app.get(StructuredLogger);
  app.useLogger(logger);
  app.use(helmet());
  app.enableCors({
    origin: (process.env.NEST_CORS_ORIGINS ?? '').split(',').map((origin) => origin.trim()).filter(Boolean),
    credentials: true,
  });
  app.setGlobalPrefix('api/v1', { exclude: ['health'] });
  app.useGlobalPipes(new ValidationPipe({
    transform: true,
    whitelist: true,
    forbidNonWhitelisted: true,
    transformOptions: { enableImplicitConversion: false },
  }));
  app.useGlobalFilters(new HttpExceptionFilter(logger));

  const port = Number(process.env.NEST_API_PORT ?? 3001);
  await app.listen(port, '127.0.0.1');
  logger.log({ event: 'api_started', port, databaseEnabled: process.env.NEST_DB_ENABLED === 'true' }, 'Bootstrap');
}

void bootstrap();
