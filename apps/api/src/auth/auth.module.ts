import { DynamicModule, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { IdentityPersistenceModule } from '../identity/identity-persistence.module';
import { AUTH_RATE_LIMITER, InMemoryAuthRateLimitAdapter } from './auth-rate-limit.adapter';
import { AuthController } from './auth.controller';
import { AuthSessionGuard } from './auth-session.guard';
import { AuthService } from './auth.service';
import { AuthSessionEntity } from './entities/auth-session.entity';

@Module({})
export class AuthModule {
  static register(enabled: boolean): DynamicModule {
    return {
      module: AuthModule,
      imports: enabled ? [TypeOrmModule.forFeature([AuthSessionEntity]), IdentityPersistenceModule.register(true)] : [],
      controllers: enabled ? [AuthController] : [],
      providers: enabled ? [AuthService, AuthSessionGuard, { provide: AUTH_RATE_LIMITER, useClass: InMemoryAuthRateLimitAdapter }] : [],
    };
  }
}
