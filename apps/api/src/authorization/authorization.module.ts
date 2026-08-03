import { DynamicModule, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthorizationAuditWriter } from './audit/authorization-audit.writer';
import { AUTHORIZATION_VERSION_CACHE, NoopAuthorizationVersionCache } from './cache/authorization-version-cache.port';
import { AuthorizationKernelService } from './authorization-kernel.service';
import {
  AUTHORIZATION_MUTATION_AUTHORITY,
  DatabaseAuthorizationMutationAuthority,
} from './mutation/authorization-mutation-authority.port';
import { AuthorizationTransactionService } from './mutation/authorization-transaction.service';
import { authorizationEntities } from './persistence/authorization.entities';
import { AuthorizationSnapshotRepository } from './persistence/authorization-snapshot.repository';
import { AuthorizationCheckController } from './authorization-check.controller';
import { AuthorizationAdminReadController } from './authorization-admin-read.controller';
import { AuthorizationAdminMutationController } from './authorization-admin-mutation.controller';
import { AuthorizationAdminQueryService } from './authorization-admin-query.service';
import { AuthorizationCellGuard } from './authorization-cell.guard';

@Module({})
export class AuthorizationModule {
  static register(enabled: boolean): DynamicModule {
    return {
      module: AuthorizationModule,
      imports: enabled ? [TypeOrmModule.forFeature([...authorizationEntities])] : [],
      controllers: enabled ? [
        AuthorizationCheckController,
        AuthorizationAdminReadController,
        AuthorizationAdminMutationController,
      ] : [],
      providers: enabled ? [
        AuthorizationSnapshotRepository,
        AuthorizationAuditWriter,
        AuthorizationTransactionService,
        AuthorizationKernelService,
        AuthorizationAdminQueryService,
        AuthorizationCellGuard,
        { provide: AUTHORIZATION_MUTATION_AUTHORITY, useClass: DatabaseAuthorizationMutationAuthority },
        { provide: AUTHORIZATION_VERSION_CACHE, useClass: NoopAuthorizationVersionCache },
      ] : [],
      exports: enabled ? [AuthorizationKernelService, AuthorizationCellGuard] : [],
      global: enabled,
    };
  }
}
