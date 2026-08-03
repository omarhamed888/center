import { DynamicModule, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AdminEntity } from '../../identity/entities/admin.entity';
import { ModelHasRoleEntity } from '../../identity/entities/model-has-role.entity';
import { RoleEntity } from '../../identity/entities/role.entity';
import { StudentEntity } from '../../identity/entities/student.entity';
import { TeacherEntity } from '../../identity/entities/teacher.entity';
import { PaymentStatusEntity } from '../../settings/payment-statuses/entities/payment-status.entity';
import { TypeEntity } from '../../settings/types/entities/type.entity';
import { GroupEntity } from '../../groups/groups/entities/group.entity';
import { StudentGroupEntity } from './entities/student-group.entity';
import { StudentsController } from './students.controller';
import { StudentsService } from './students.service';

@Module({})
export class StudentsModule {
  static register(enabled: boolean): DynamicModule {
    return {
      module: StudentsModule,
      imports: enabled
        ? [TypeOrmModule.forFeature([
          StudentEntity,
          AdminEntity,
          TeacherEntity,
          RoleEntity,
          ModelHasRoleEntity,
          TypeEntity,
          PaymentStatusEntity,
          GroupEntity,
          StudentGroupEntity,
        ])]
        : [],
      controllers: enabled ? [StudentsController] : [],
      providers: enabled ? [StudentsService] : [],
    };
  }
}
