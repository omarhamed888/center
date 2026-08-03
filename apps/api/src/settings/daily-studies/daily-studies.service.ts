import { ConflictException, Injectable, NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { DailyStudyEntity } from './entities/daily-study.entity';
import { DailyStudyTranslationEntity } from './entities/daily-study-translation.entity';
import { resolveCrudListPage, type CrudListPageInput } from '../../common/pagination/crud-list-pagination';

const DEFAULT_LOCALE = 'ar';

@Injectable()
export class DailyStudiesService {
  constructor(
    private readonly source: DataSource,
    @InjectRepository(DailyStudyEntity) private readonly dailyStudies: Repository<DailyStudyEntity>,
    @InjectRepository(DailyStudyTranslationEntity)
    private readonly translations: Repository<DailyStudyTranslationEntity>,
  ) {}

  async list(query: CrudListPageInput = {}) {
    try {
      const page = resolveCrudListPage(query);
      const rows = await this.dailyStudies.createQueryBuilder('dailyStudy')
        .leftJoinAndSelect('dailyStudy.translations', 'translation')
        .orderBy('dailyStudy.id', 'DESC')
        .skip(page.skip)
        .take(page.take)
        .getMany();
      return rows.map((row) => this.map(row));
    } catch {
      throw new ServiceUnavailableException('Daily studies service unavailable.');
    }
  }

  async create(name: string, color: string) {
    const trimmed = name.trim();
    const trimmedColor = color.trim();
    if (!trimmed) throw new ConflictException('Name already exists.');
    if (!trimmedColor) throw new ConflictException('Color already exists.');
    try {
      // Mirror Laravel DailyStudyRequest: unique on daily_study_translations.name
      const existingName = await this.translations.findOne({ where: { name: trimmed } });
      if (existingName) throw new ConflictException('Name already exists.');
      // Mirror Laravel DailyStudyRequest: unique on daily_studys.color
      const existingColor = await this.dailyStudies.findOne({ where: { color: trimmedColor } });
      if (existingColor) throw new ConflictException('Color already exists.');
      return await this.source.transaction(async (manager) => {
        const dailyStudy = await manager.save(DailyStudyEntity, {
          active: true,
          color: trimmedColor,
          createdAt: new Date(),
          updatedAt: new Date(),
        });
        await manager.save(DailyStudyTranslationEntity, {
          dailyStudyId: dailyStudy.id,
          locale: DEFAULT_LOCALE,
          name: trimmed,
          createdAt: new Date(),
          updatedAt: new Date(),
        });
        const loaded = await manager.findOne(DailyStudyEntity, {
          where: { id: dailyStudy.id },
          relations: { translations: true },
        });
        if (!loaded) throw new ServiceUnavailableException('Daily studies service unavailable.');
        return this.map(loaded);
      });
    } catch (error) {
      if (error instanceof ConflictException) throw error;
      throw new ServiceUnavailableException('Daily studies service unavailable.');
    }
  }

  async update(id: string, locale: string, name: string, color: string) {
    const trimmed = name.trim();
    const trimmedColor = color.trim();
    try {
      const dailyStudy = await this.dailyStudies.findOne({ where: { id }, relations: { translations: true } });
      if (!dailyStudy) throw new NotFoundException('Not found.');
      // Mirror Laravel unique:daily_study_translations ignore daily_study_id
      const nameClash = await this.translations.createQueryBuilder('translation')
        .where('translation.name = :name', { name: trimmed })
        .andWhere('translation.daily_study_id <> :id', { id })
        .getOne();
      if (nameClash) throw new ConflictException('Name already exists.');
      // Mirror Laravel unique:daily_studys ignore id
      const colorClash = await this.dailyStudies.createQueryBuilder('dailyStudy')
        .where('dailyStudy.color = :color', { color: trimmedColor })
        .andWhere('dailyStudy.id <> :id', { id })
        .getOne();
      if (colorClash) throw new ConflictException('Color already exists.');
      const translation = dailyStudy.translations.find((item) => item.locale === locale);
      if (translation) {
        translation.name = trimmed;
        translation.updatedAt = new Date();
        await this.translations.save(translation);
      } else {
        await this.translations.save({
          dailyStudyId: id,
          locale,
          name: trimmed,
          createdAt: new Date(),
          updatedAt: new Date(),
        });
      }
      dailyStudy.color = trimmedColor;
      dailyStudy.updatedAt = new Date();
      await this.dailyStudies.save(dailyStudy);
      const loaded = await this.dailyStudies.findOne({ where: { id }, relations: { translations: true } });
      if (!loaded) throw new NotFoundException('Not found.');
      return this.map(loaded, locale);
    } catch (error) {
      if (error instanceof NotFoundException || error instanceof ConflictException) throw error;
      throw new ServiceUnavailableException('Daily studies service unavailable.');
    }
  }

  async remove(id: string) {
    try {
      const dailyStudy = await this.dailyStudies.findOne({ where: { id } });
      if (!dailyStudy) throw new NotFoundException('Not found.');
      await this.dailyStudies.softRemove(dailyStudy);
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      throw new ServiceUnavailableException('Daily studies service unavailable.');
    }
  }

  async changeActive(id: string, value: string) {
    try {
      const dailyStudy = await this.dailyStudies.findOne({ where: { id } });
      if (!dailyStudy) {
        return { type: 'error' as const, text: 'Something went wrong during the process.' };
      }
      dailyStudy.active = value === 'true';
      dailyStudy.updatedAt = new Date();
      await this.dailyStudies.save(dailyStudy);
      return {
        type: 'success' as const,
        text: value === 'true' ? 'Record activated successfully.' : 'Record deactivated successfully.',
      };
    } catch {
      return { type: 'error' as const, text: 'Something went wrong.' };
    }
  }

  private map(row: DailyStudyEntity, preferredLocale = DEFAULT_LOCALE) {
    const translation = row.translations.find((item) => item.locale === preferredLocale)
      ?? row.translations[0];
    return {
      id: String(row.id),
      name: translation?.name ?? '',
      color: row.color,
      active: Boolean(row.active),
      locale: translation?.locale ?? preferredLocale,
    };
  }
}
