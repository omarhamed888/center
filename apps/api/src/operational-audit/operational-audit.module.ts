import { DynamicModule, Global, Module } from '@nestjs/common';
import { OperationalAuditService } from './operational-audit.service';

@Global()
@Module({})
export class OperationalAuditModule {
  static register(enabled: boolean): DynamicModule {
    return {
      module: OperationalAuditModule,
      providers: enabled ? [OperationalAuditService] : [],
      exports: enabled ? [OperationalAuditService] : [],
    };
  }
}
