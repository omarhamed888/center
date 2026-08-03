import { ConflictException, Injectable, NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { GradeEntity } from './entities/grade.entity';
import { GradeTranslationEntity } from './entities/grade-translation.entity';
import { resolveCrudListPage, type CrudListPageInput } from '../../common/pagination/crud-list-pagination';

const DEFAULT_LOCALE = 'ar';

@Injectable()
export class GradesService {
  constructor(
    private readonly source: DataSource,
    @InjectRepository(GradeEntity) private readonly grades: Repository<GradeEntity>,
    @InjectRepository(GradeTranslationEntity)
    private readonly translations: Repository<GradeTranslationEntity>,
  ) {}

  async list(query: CrudListPageInput = {}) {
    try {
      const page = resolveCrudListPage(query);
      const rows = await this.grades.createQueryBuilder('grade')
        .leftJoinAndSelect('grade.translations', 'translation')
        .orderBy('grade.id', 'DESC')
        .skip(page.skip)
        .take(page.take)
        .getMany();
      return rows.map((row) => this.map(row));
    } catch {
      throw new ServiceUnavailableException('Grades service unavailable.');
    }
  }

  async create(name: string, color: string) {
    const trimmed = name.trim();
    const trimmedColor = color.trim();
    if (!trimmed) throw new ConflictException('Name already exists.');
    if (!trimmedColor) throw new ConflictException('Color already exists.');
    try {
      // Mirror Laravel GradeSettingsRequest: unique on grade_setting_translations.name
      const existingName = await this.translations.findOne({ where: { name: trimmed } });
      if (existingName) throw new ConflictException('Name already exists.');
      // Mirror Laravel GradeSettingsRequest: unique on grade_settings.color
      const existingColor = await this.grades.findOne({ where: { color: trimmedColor } });
      if (existingColor) throw new ConflictException('Color already exists.');
      return await this.source.transaction(async (manager) => {
        const grade = await manager.save(GradeEntity, {
          active: true,
          color: trimmedColor,
          createdAt: new Date(),
          updatedAt: new Date(),
        });
        await manager.save(GradeTranslationEntity, {
          gradeSettingsId: grade.id,
          locale: DEFAULT_LOCALE,
          name: trimmed,
          createdAt: new Date(),
          updatedAt: new Date(),
        });
        const loaded = await manager.findOne(GradeEntity, {
          where: { id: grade.id },
          relations: { translations: true },
        });
        if (!loaded) throw new ServiceUnavailableException('Grades service unavailable.');
        return this.map(loaded);
      });
    } catch (error) {
      if (error instanceof ConflictException) throw error;
      throw new ServiceUnavailableException('Grades service unavailable.');
    }
  }

  async update(id: string, locale: string, name: string, color: string) {
    const trimmed = name.trim();
    const trimmedColor = color.trim();
    try {
      const grade = await this.grades.findOne({ where: { id }, relations: { translations: true } });
      if (!grade) throw new NotFoundException('Not found.');
      // Mirror Laravel unique:grade_setting_translations ignore grade_settings_id
      const nameClash = await this.translations.createQueryBuilder('translation')
        .where('translation.name = :name', { name: trimmed })
        .andWhere('translation.grade_settings_id <> :id', { id })
        .getOne();
      if (nameClash) throw new ConflictException('Name already exists.');
      // Mirror Laravel unique:grade_settings ignore id
      const colorClash = await this.grades.createQueryBuilder('grade')
        .where('grade.color = :color', { color: trimmedColor })
        .andWhere('grade.id <> :id', { id })
        .getOne();
      if (colorClash) throw new ConflictException('Color already exists.');
      const translation = grade.translations.find((item) => item.locale === locale);
      if (translation) {
        translation.name = trimmed;
        translation.updatedAt = new Date();
        await this.translations.save(translation);
      } else {
        await this.translations.save({
          gradeSettingsId: id,
          locale,
          name: trimmed,
          createdAt: new Date(),
          updatedAt: new Date(),
        });
      }
      grade.color = trimmedColor;
      grade.updatedAt = new Date();
      await this.grades.save(grade);
      const loaded = await this.grades.findOne({ where: { id }, relations: { translations: true } });
      if (!loaded) throw new NotFoundException('Not found.');
      return this.map(loaded, locale);
    } catch (error) {
      if (error instanceof NotFoundException || error instanceof ConflictException) throw error;
      throw new ServiceUnavailableException('Grades service unavailable.');
    }
  }

  async remove(id: string) {
    try {
      const grade = await this.grades.findOne({ where: { id } });
      if (!grade) throw new NotFoundException('Not found.');
      await this.grades.softRemove(grade);
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      throw new ServiceUnavailableException('Grades service unavailable.');
    }
  }

  async changeActive(id: string, value: string) {
    try {
      const grade = await this.grades.findOne({ where: { id } });
      if (!grade) {
        return { type: 'error' as const, text: 'Something went wrong during the process.' };
      }
      grade.active = value === 'true';
      grade.updatedAt = new Date();
      await this.grades.save(grade);
      return {
        type: 'success' as const,
        text: value === 'true' ? 'Record activated successfully.' : 'Record deactivated successfully.',
      };
    } catch {
      return { type: 'error' as const, text: 'Something went wrong.' };
    }
  }

  private map(row: GradeEntity, preferredLocale = DEFAULT_LOCALE) {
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
