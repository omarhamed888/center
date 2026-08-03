import { ConflictException, Injectable, NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { BehaviorEntity } from './entities/behavior.entity';
import { BehaviorTranslationEntity } from './entities/behavior-translation.entity';
import { resolveCrudListPage, type CrudListPageInput } from '../../common/pagination/crud-list-pagination';

const DEFAULT_LOCALE = 'ar';

@Injectable()
export class BehaviorsService {
  constructor(
    private readonly source: DataSource,
    @InjectRepository(BehaviorEntity) private readonly behaviors: Repository<BehaviorEntity>,
    @InjectRepository(BehaviorTranslationEntity) private readonly translations: Repository<BehaviorTranslationEntity>,
  ) {}

  async list(query: CrudListPageInput = {}) {
    try {
      const page = resolveCrudListPage(query);
      const rows = await this.behaviors.createQueryBuilder('behavior')
        .leftJoinAndSelect('behavior.translations', 'translation')
        .orderBy('behavior.id', 'DESC')
        .skip(page.skip)
        .take(page.take)
        .getMany();
      return rows.map((row) => this.map(row));
    } catch {
      throw new ServiceUnavailableException('Behaviors service unavailable.');
    }
  }

  async create(name: string, color: string) {
    const trimmed = name.trim();
    const trimmedColor = color.trim();
    if (!trimmed) throw new ConflictException('Name already exists.');
    if (!trimmedColor) throw new ConflictException('Color already exists.');
    try {
      // Mirror Laravel StudentBehaviorRequest: unique on student_behavior_translations.name
      const existingName = await this.translations.findOne({ where: { name: trimmed } });
      if (existingName) throw new ConflictException('Name already exists.');
      // Mirror Laravel StudentBehaviorRequest: unique on student_behaviors.color
      const existingColor = await this.behaviors.findOne({ where: { color: trimmedColor } });
      if (existingColor) throw new ConflictException('Color already exists.');
      return await this.source.transaction(async (manager) => {
        const behavior = await manager.save(BehaviorEntity, {
          active: true,
          color: trimmedColor,
          createdAt: new Date(),
          updatedAt: new Date(),
        });
        await manager.save(BehaviorTranslationEntity, {
          behaviorId: behavior.id,
          locale: DEFAULT_LOCALE,
          name: trimmed,
          createdAt: new Date(),
          updatedAt: new Date(),
        });
        const loaded = await manager.findOne(BehaviorEntity, {
          where: { id: behavior.id },
          relations: { translations: true },
        });
        if (!loaded) throw new ServiceUnavailableException('Behaviors service unavailable.');
        return this.map(loaded);
      });
    } catch (error) {
      if (error instanceof ConflictException) throw error;
      throw new ServiceUnavailableException('Behaviors service unavailable.');
    }
  }

  async update(id: string, locale: string, name: string, color: string) {
    const trimmed = name.trim();
    const trimmedColor = color.trim();
    try {
      const behavior = await this.behaviors.findOne({ where: { id }, relations: { translations: true } });
      if (!behavior) throw new NotFoundException('Not found.');
      // Mirror Laravel unique:student_behavior_translations ignore student_behavior_id
      const nameClash = await this.translations.createQueryBuilder('translation')
        .where('translation.name = :name', { name: trimmed })
        .andWhere('translation.student_behavior_id <> :id', { id })
        .getOne();
      if (nameClash) throw new ConflictException('Name already exists.');
      // Mirror Laravel unique:student_behaviors ignore id
      const colorClash = await this.behaviors.createQueryBuilder('behavior')
        .where('behavior.color = :color', { color: trimmedColor })
        .andWhere('behavior.id <> :id', { id })
        .getOne();
      if (colorClash) throw new ConflictException('Color already exists.');
      const translation = behavior.translations.find((item) => item.locale === locale);
      if (translation) {
        translation.name = trimmed;
        translation.updatedAt = new Date();
        await this.translations.save(translation);
      } else {
        await this.translations.save({
          behaviorId: id,
          locale,
          name: trimmed,
          createdAt: new Date(),
          updatedAt: new Date(),
        });
      }
      behavior.color = trimmedColor;
      behavior.updatedAt = new Date();
      await this.behaviors.save(behavior);
      const loaded = await this.behaviors.findOne({ where: { id }, relations: { translations: true } });
      if (!loaded) throw new NotFoundException('Not found.');
      return this.map(loaded, locale);
    } catch (error) {
      if (error instanceof NotFoundException || error instanceof ConflictException) throw error;
      throw new ServiceUnavailableException('Behaviors service unavailable.');
    }
  }

  async remove(id: string) {
    try {
      const behavior = await this.behaviors.findOne({ where: { id } });
      if (!behavior) throw new NotFoundException('Not found.');
      await this.behaviors.softRemove(behavior);
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      throw new ServiceUnavailableException('Behaviors service unavailable.');
    }
  }

  async changeActive(id: string, value: string) {
    try {
      const behavior = await this.behaviors.findOne({ where: { id } });
      if (!behavior) {
        return { type: 'error' as const, text: 'Something went wrong during the process.' };
      }
      behavior.active = value === 'true';
      behavior.updatedAt = new Date();
      await this.behaviors.save(behavior);
      return {
        type: 'success' as const,
        text: value === 'true' ? 'Record activated successfully.' : 'Record deactivated successfully.',
      };
    } catch {
      return { type: 'error' as const, text: 'Something went wrong.' };
    }
  }

  private map(row: BehaviorEntity, preferredLocale = DEFAULT_LOCALE) {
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
