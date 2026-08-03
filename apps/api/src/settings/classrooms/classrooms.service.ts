import { ConflictException, Injectable, NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { ClassroomEntity } from './entities/classroom.entity';
import { ClassroomTranslationEntity } from './entities/classroom-translation.entity';
import { resolveCrudListPage, type CrudListPageInput } from '../../common/pagination/crud-list-pagination';

const DEFAULT_LOCALE = 'ar';

@Injectable()
export class ClassroomsService {
  constructor(
    private readonly source: DataSource,
    @InjectRepository(ClassroomEntity) private readonly classrooms: Repository<ClassroomEntity>,
    @InjectRepository(ClassroomTranslationEntity) private readonly translations: Repository<ClassroomTranslationEntity>,
  ) {}

  async list(query: CrudListPageInput = {}) {
    try {
      const page = resolveCrudListPage(query);
      const rows = await this.classrooms.createQueryBuilder('classroom')
        .leftJoinAndSelect('classroom.translations', 'translation')
        .orderBy('classroom.id', 'DESC')
        .skip(page.skip)
        .take(page.take)
        .getMany();
      return rows.map((row) => this.map(row));
    } catch {
      throw new ServiceUnavailableException('Classrooms service unavailable.');
    }
  }

  async create(name: string) {
    const trimmed = name.trim();
    if (!trimmed) throw new ConflictException('Name already exists.');
    try {
      // Mirror Laravel ClassroomRequest: unique on classroom_translations.name
      const existing = await this.translations.findOne({ where: { name: trimmed } });
      if (existing) throw new ConflictException('Name already exists.');
      return await this.source.transaction(async (manager) => {
        const classroom = await manager.save(ClassroomEntity, {
          active: true,
          createdAt: new Date(),
          updatedAt: new Date(),
        });
        await manager.save(ClassroomTranslationEntity, {
          classroomId: classroom.id,
          locale: DEFAULT_LOCALE,
          name: trimmed,
          createdAt: new Date(),
          updatedAt: new Date(),
        });
        const loaded = await manager.findOne(ClassroomEntity, {
          where: { id: classroom.id },
          relations: { translations: true },
        });
        if (!loaded) throw new ServiceUnavailableException('Classrooms service unavailable.');
        return this.map(loaded);
      });
    } catch (error) {
      if (error instanceof ConflictException) throw error;
      throw new ServiceUnavailableException('Classrooms service unavailable.');
    }
  }

  async update(id: string, locale: string, name: string) {
    const trimmed = name.trim();
    try {
      const classroom = await this.classrooms.findOne({ where: { id }, relations: { translations: true } });
      if (!classroom) throw new NotFoundException('Not found.');
      // Mirror Laravel unique:classroom_translations ignore classroom_id
      const clash = await this.translations.createQueryBuilder('translation')
        .where('translation.name = :name', { name: trimmed })
        .andWhere('translation.classroom_id <> :id', { id })
        .getOne();
      if (clash) throw new ConflictException('Name already exists.');
      const translation = classroom.translations.find((item) => item.locale === locale);
      if (translation) {
        translation.name = trimmed;
        translation.updatedAt = new Date();
        await this.translations.save(translation);
      } else {
        await this.translations.save({
          classroomId: id,
          locale,
          name: trimmed,
          createdAt: new Date(),
          updatedAt: new Date(),
        });
      }
      classroom.updatedAt = new Date();
      await this.classrooms.save(classroom);
      const loaded = await this.classrooms.findOne({ where: { id }, relations: { translations: true } });
      if (!loaded) throw new NotFoundException('Not found.');
      return this.map(loaded, locale);
    } catch (error) {
      if (error instanceof NotFoundException || error instanceof ConflictException) throw error;
      throw new ServiceUnavailableException('Classrooms service unavailable.');
    }
  }

  async remove(id: string) {
    try {
      const classroom = await this.classrooms.findOne({ where: { id } });
      if (!classroom) throw new NotFoundException('Not found.');
      await this.classrooms.softRemove(classroom);
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      throw new ServiceUnavailableException('Classrooms service unavailable.');
    }
  }

  async changeActive(id: string, value: string) {
    try {
      const classroom = await this.classrooms.findOne({ where: { id } });
      if (!classroom) {
        return { type: 'error' as const, text: 'Something went wrong during the process.' };
      }
      classroom.active = value === 'true';
      classroom.updatedAt = new Date();
      await this.classrooms.save(classroom);
      return {
        type: 'success' as const,
        text: value === 'true' ? 'Record activated successfully.' : 'Record deactivated successfully.',
      };
    } catch {
      return { type: 'error' as const, text: 'Something went wrong.' };
    }
  }

  private map(row: ClassroomEntity, preferredLocale = DEFAULT_LOCALE) {
    const translation = row.translations.find((item) => item.locale === preferredLocale)
      ?? row.translations[0];
    return {
      id: String(row.id),
      name: translation?.name ?? '',
      active: Boolean(row.active),
      locale: translation?.locale ?? preferredLocale,
    };
  }
}
