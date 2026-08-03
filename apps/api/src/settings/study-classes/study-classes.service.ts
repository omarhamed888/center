import { ConflictException, Injectable, NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { StudyClassEntity } from './entities/study-class.entity';
import { StudyClassTranslationEntity } from './entities/study-class-translation.entity';
import { resolveCrudListPage, type CrudListPageInput } from '../../common/pagination/crud-list-pagination';

const DEFAULT_LOCALE = 'ar';

@Injectable()
export class StudyClassesService {
  constructor(
    private readonly source: DataSource,
    @InjectRepository(StudyClassEntity) private readonly studyClasses: Repository<StudyClassEntity>,
    @InjectRepository(StudyClassTranslationEntity) private readonly translations: Repository<StudyClassTranslationEntity>,
  ) {}

  async list(query: CrudListPageInput = {}) {
    try {
      const page = resolveCrudListPage(query);
      const rows = await this.studyClasses.createQueryBuilder('studyClass')
        .leftJoinAndSelect('studyClass.translations', 'translation')
        .orderBy('studyClass.id', 'DESC')
        .skip(page.skip)
        .take(page.take)
        .getMany();
      return rows.map((row) => this.map(row));
    } catch {
      throw new ServiceUnavailableException('Study classes service unavailable.');
    }
  }

  async create(name: string) {
    const trimmed = name.trim();
    if (!trimmed) throw new ConflictException('Name already exists.');
    try {
      // Mirror Laravel StudyClassRequest: unique on study_class_translations.name
      const existing = await this.translations.findOne({ where: { name: trimmed } });
      if (existing) throw new ConflictException('Name already exists.');
      return await this.source.transaction(async (manager) => {
        const studyClass = await manager.save(StudyClassEntity, {
          active: true,
          createdAt: new Date(),
          updatedAt: new Date(),
        });
        await manager.save(StudyClassTranslationEntity, {
          studyClassId: studyClass.id,
          locale: DEFAULT_LOCALE,
          name: trimmed,
          createdAt: new Date(),
          updatedAt: new Date(),
        });
        const loaded = await manager.findOne(StudyClassEntity, {
          where: { id: studyClass.id },
          relations: { translations: true },
        });
        if (!loaded) throw new ServiceUnavailableException('Study classes service unavailable.');
        return this.map(loaded);
      });
    } catch (error) {
      if (error instanceof ConflictException) throw error;
      throw new ServiceUnavailableException('Study classes service unavailable.');
    }
  }

  async update(id: string, locale: string, name: string) {
    const trimmed = name.trim();
    try {
      const studyClass = await this.studyClasses.findOne({ where: { id }, relations: { translations: true } });
      if (!studyClass) throw new NotFoundException('Not found.');
      // Mirror Laravel unique:study_class_translations ignore study_class_id
      const clash = await this.translations.createQueryBuilder('translation')
        .where('translation.name = :name', { name: trimmed })
        .andWhere('translation.study_class_id <> :id', { id })
        .getOne();
      if (clash) throw new ConflictException('Name already exists.');
      const translation = studyClass.translations.find((item) => item.locale === locale);
      if (translation) {
        translation.name = trimmed;
        translation.updatedAt = new Date();
        await this.translations.save(translation);
      } else {
        await this.translations.save({
          studyClassId: id,
          locale,
          name: trimmed,
          createdAt: new Date(),
          updatedAt: new Date(),
        });
      }
      studyClass.updatedAt = new Date();
      await this.studyClasses.save(studyClass);
      const loaded = await this.studyClasses.findOne({ where: { id }, relations: { translations: true } });
      if (!loaded) throw new NotFoundException('Not found.');
      return this.map(loaded, locale);
    } catch (error) {
      if (error instanceof NotFoundException || error instanceof ConflictException) throw error;
      throw new ServiceUnavailableException('Study classes service unavailable.');
    }
  }

  async remove(id: string) {
    try {
      const studyClass = await this.studyClasses.findOne({ where: { id } });
      if (!studyClass) throw new NotFoundException('Not found.');
      await this.studyClasses.softRemove(studyClass);
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      throw new ServiceUnavailableException('Study classes service unavailable.');
    }
  }

  async changeActive(id: string, value: string) {
    try {
      const studyClass = await this.studyClasses.findOne({ where: { id } });
      if (!studyClass) {
        return { type: 'error' as const, text: 'Something went wrong during the process.' };
      }
      studyClass.active = value === 'true';
      studyClass.updatedAt = new Date();
      await this.studyClasses.save(studyClass);
      return {
        type: 'success' as const,
        text: value === 'true' ? 'Record activated successfully.' : 'Record deactivated successfully.',
      };
    } catch {
      return { type: 'error' as const, text: 'Something went wrong.' };
    }
  }

  private map(row: StudyClassEntity, preferredLocale = DEFAULT_LOCALE) {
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
