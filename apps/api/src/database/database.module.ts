import { DynamicModule, Injectable, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { HealthIndicatorResult, HealthIndicatorService, TerminusModule } from '@nestjs/terminus';
import { TypeOrmModule, TypeOrmModuleOptions } from '@nestjs/typeorm';
import { createConnection } from 'mysql2/promise';

export function createTypeOrmOptions(config: ConfigService): TypeOrmModuleOptions {
  const ssl = config.getOrThrow<boolean>('NEST_DB_SSL');
  return {
    type: 'mysql', host: config.getOrThrow<string>('NEST_DB_HOST'), port: config.getOrThrow<number>('NEST_DB_PORT'),
    username: config.getOrThrow<string>('NEST_DB_USERNAME'), password: config.getOrThrow<string>('NEST_DB_PASSWORD'),
    database: config.getOrThrow<string>('NEST_DB_DATABASE'), autoLoadEntities: true, synchronize: false,
    migrationsRun: false, migrations: ['dist/database/migrations/*.js'], migrationsTableName: 'nest_migrations', timezone: 'Z', ssl: ssl ? { rejectUnauthorized: true } : undefined,
  };
}

@Injectable()
export class DatabaseReadinessIndicator {
  constructor(private readonly config: ConfigService, private readonly indicator: HealthIndicatorService) {}

  async check(key = 'database'): Promise<HealthIndicatorResult> {
    if (!this.config.getOrThrow<boolean>('NEST_DB_ENABLED')) return this.indicator.check(key).up({ enabled: false });
    let connection: Awaited<ReturnType<typeof createConnection>> | undefined;
    try {
      connection = await createConnection({
        host: this.config.getOrThrow<string>('NEST_DB_HOST'), port: this.config.getOrThrow<number>('NEST_DB_PORT'),
        user: this.config.getOrThrow<string>('NEST_DB_USERNAME'), password: this.config.getOrThrow<string>('NEST_DB_PASSWORD'),
        database: this.config.getOrThrow<string>('NEST_DB_DATABASE'), connectTimeout: 3000,
        timezone: 'Z', ssl: this.config.getOrThrow<boolean>('NEST_DB_SSL') ? { rejectUnauthorized: true } : undefined,
      });
      await connection.query('SELECT 1');
      return this.indicator.check(key).up();
    } catch {
      return this.indicator.check(key).down();
    } finally { await connection?.end(); }
  }
}

@Module({})
export class DatabaseModule {
  static register(enabled: boolean): DynamicModule {
    return {
      module: DatabaseModule, global: true,
      imports: [TerminusModule, ...(enabled ? [TypeOrmModule.forRootAsync({ inject: [ConfigService], useFactory: createTypeOrmOptions })] : [])],
      providers: [DatabaseReadinessIndicator], exports: [DatabaseReadinessIndicator],
    };
  }
}
