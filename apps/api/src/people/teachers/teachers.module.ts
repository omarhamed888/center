import { DynamicModule, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AdminEntity } from '../../identity/entities/admin.entity';
import { ModelHasRoleEntity } from '../../identity/entities/model-has-role.entity';
import { RoleEntity } from '../../identity/entities/role.entity';
import { StudentEntity } from '../../identity/entities/student.entity';
import { TeacherEntity } from '../../identity/entities/teacher.entity';
import { TeachersController } from './teachers.controller';
import { TeachersService } from './teachers.service';

@Module({})
export class TeachersModule {
  static register(enabled: boolean): DynamicModule {
    return {
      module: TeachersModule,
      imports: enabled
        ? [TypeOrmModule.forFeature([
          TeacherEntity,
          AdminEntity,
          StudentEntity,
          RoleEntity,
          ModelHasRoleEntity,
        ])]
        : [],
      controllers: enabled ? [TeachersController] : [],
      providers: enabled ? [TeachersService] : [],
    };
  }
}
