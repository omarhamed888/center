import { DynamicModule, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { IdentityRepository } from './identity.repository';
import { AdminEntity } from './entities/admin.entity';
import { ModelHasPermissionEntity } from './entities/model-has-permission.entity';
import { ModelHasRoleEntity } from './entities/model-has-role.entity';
import { PermissionEntity } from './entities/permission.entity';
import { RoleEntity } from './entities/role.entity';
import { RoleHasPermissionEntity } from './entities/role-has-permission.entity';
import { StudentEntity } from './entities/student.entity';
import { TeacherEntity } from './entities/teacher.entity';
import { StructuredLogger } from '../observability/structured-logger.service';

export const identityEntities = [AdminEntity, TeacherEntity, StudentEntity, RoleEntity, PermissionEntity, ModelHasRoleEntity, ModelHasPermissionEntity, RoleHasPermissionEntity];

@Module({})
export class IdentityPersistenceModule {
  static register(enabled: boolean): DynamicModule {
    return {
      module: IdentityPersistenceModule,
      imports: enabled ? [TypeOrmModule.forFeature(identityEntities)] : [],
      providers: enabled ? [StructuredLogger, IdentityRepository] : [],
      exports: enabled ? [IdentityRepository] : [],
    };
  }
}
