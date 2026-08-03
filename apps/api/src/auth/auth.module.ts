import { DynamicModule, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { IdentityPersistenceModule } from '../identity/identity-persistence.module';
import { AUTH_RATE_LIMITER, MySqlAuthRateLimitAdapter } from './auth-rate-limit.adapter';
import { AuthController } from './auth.controller';
import { AuthSessionGuard } from './auth-session.guard';
import { AuthService } from './auth.service';
import { AuthSessionEntity } from './entities/auth-session.entity';

@Module({})
export class AuthModule {
  static register(enabled: boolean): DynamicModule {
    return {
      module: AuthModule,
      global: true,
      imports: enabled ? [TypeOrmModule.forFeature([AuthSessionEntity]), IdentityPersistenceModule.register(true)] : [],
      controllers: enabled ? [AuthController] : [],
      providers: enabled ? [AuthService, AuthSessionGuard, { provide: AUTH_RATE_LIMITER, useClass: MySqlAuthRateLimitAdapter }] : [],
      // AuthService is exported only so AuthSessionGuard can resolve outside AuthModule.
      exports: enabled ? [AuthSessionGuard, AuthService] : [],
    };
  }
}
