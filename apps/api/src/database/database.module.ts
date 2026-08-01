import { DynamicModule, Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule, TypeOrmModuleOptions } from '@nestjs/typeorm';

export function createTypeOrmOptions(config: ConfigService): TypeOrmModuleOptions {
  const ssl = config.get<boolean>('NEST_DB_SSL', false);

  return {
    type: 'mysql',
    host: config.getOrThrow<string>('NEST_DB_HOST'),
    port: config.getOrThrow<number>('NEST_DB_PORT'),
    username: config.getOrThrow<string>('NEST_DB_USERNAME'),
    password: config.getOrThrow<string>('NEST_DB_PASSWORD'),
    database: config.getOrThrow<string>('NEST_DB_DATABASE'),
    autoLoadEntities: true,
    synchronize: false,
    migrationsRun: false,
    migrations: ['dist/database/migrations/*.js'],
    ssl: ssl ? { rejectUnauthorized: true } : undefined,
  };
}

@Module({})
export class DatabaseModule {
  static register(): DynamicModule {
    // A sanitized development database is intentionally opt-in during migration.
    // Tests and health checks must not open a connection to an inherited database.
    const enabled = process.env.NEST_DB_ENABLED === 'true';

    return {
      module: DatabaseModule,
      imports: enabled
        ? [
            TypeOrmModule.forRootAsync({
              imports: [ConfigModule],
              inject: [ConfigService],
              useFactory: createTypeOrmOptions,
            }),
          ]
        : [],
    };
  }
}
