import { DynamicModule, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ClassroomsController } from './classrooms.controller';
import { ClassroomsService } from './classrooms.service';
import { ClassroomEntity } from './entities/classroom.entity';
import { ClassroomTranslationEntity } from './entities/classroom-translation.entity';

@Module({})
export class ClassroomsModule {
  static register(enabled: boolean): DynamicModule {
    return {
      module: ClassroomsModule,
      imports: enabled ? [TypeOrmModule.forFeature([ClassroomEntity, ClassroomTranslationEntity])] : [],
      controllers: enabled ? [ClassroomsController] : [],
      providers: enabled ? [ClassroomsService] : [],
    };
  }
}
