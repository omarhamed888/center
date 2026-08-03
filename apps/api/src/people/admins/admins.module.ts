import { DynamicModule, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AdminEntity } from '../../identity/entities/admin.entity';
import { ModelHasRoleEntity } from '../../identity/entities/model-has-role.entity';
import { RoleEntity } from '../../identity/entities/role.entity';
import { AdminsController } from './admins.controller';
import { AdminsService } from './admins.service';

@Module({})
export class AdminsModule {
  static register(enabled: boolean): DynamicModule {
    return {
      module: AdminsModule,
      imports: enabled
        ? [TypeOrmModule.forFeature([
          AdminEntity,
          RoleEntity,
          ModelHasRoleEntity,
        ])]
        : [],
      controllers: enabled ? [AdminsController] : [],
      providers: enabled ? [AdminsService] : [],
    };
  }
}
