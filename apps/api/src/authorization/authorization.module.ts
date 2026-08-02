import { Module } from '@nestjs/common';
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

/** Internal-only in Phase 5A: intentionally absent from AppModule and has no controllers. */
@Module({
  imports: [TypeOrmModule.forFeature([...authorizationEntities])],
  providers: [
    AuthorizationSnapshotRepository,
    AuthorizationAuditWriter,
    AuthorizationTransactionService,
    AuthorizationKernelService,
    { provide: AUTHORIZATION_MUTATION_AUTHORITY, useClass: DatabaseAuthorizationMutationAuthority },
    { provide: AUTHORIZATION_VERSION_CACHE, useClass: NoopAuthorizationVersionCache },
  ],
  exports: [AuthorizationKernelService],
})
export class AuthorizationModule {}
