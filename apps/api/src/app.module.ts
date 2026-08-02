import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { config as loadEnv } from 'dotenv';
import { resolve } from 'path';
import { validateEnvironment } from './config/env.validation';
import { DatabaseModule } from './database/database.module';
import { HealthModule } from './health/health.module';
import { IdentityPersistenceModule } from './identity/identity-persistence.module';
import { StructuredLogger } from './observability/structured-logger.service';
import { RequestIdMiddleware } from './common/middleware/request-id.middleware';

loadEnv({ path: resolve(process.cwd(), '../../.env'), override: false, quiet: true });
loadEnv({ path: resolve(process.cwd(), '.env'), override: false, quiet: true });

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['../../.env', '.env'],
      validate: validateEnvironment,
    }),
    DatabaseModule.register(process.env.NEST_DB_ENABLED === 'true'),
    IdentityPersistenceModule.register(process.env.NEST_DB_ENABLED === 'true'),
    HealthModule,
  ],
  providers: [StructuredLogger],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void { consumer.apply(RequestIdMiddleware).forRoutes('*'); }
}
