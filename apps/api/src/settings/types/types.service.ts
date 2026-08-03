import { ConflictException, Injectable, NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { TypeEntity } from './entities/type.entity';
import { TypeTranslationEntity } from './entities/type-translation.entity';
import { resolveCrudListPage, type CrudListPageInput } from '../../common/pagination/crud-list-pagination';

const DEFAULT_LOCALE = 'ar';

@Injectable()
export class TypesService {
  constructor(
    private readonly source: DataSource,
    @InjectRepository(TypeEntity) private readonly types: Repository<TypeEntity>,
    @InjectRepository(TypeTranslationEntity) private readonly translations: Repository<TypeTranslationEntity>,
  ) {}

  async list(query: CrudListPageInput = {}) {
    try {
      const page = resolveCrudListPage(query);
      const rows = await this.types.createQueryBuilder('type')
        .leftJoinAndSelect('type.translations', 'translation')
        .orderBy('type.id', 'DESC')
        .skip(page.skip)
        .take(page.take)
        .getMany();
      return rows.map((row) => this.map(row));
    } catch {
      throw new ServiceUnavailableException('Types service unavailable.');
    }
  }

  async create(name: string) {
    const trimmed = name.trim();
    if (!trimmed) throw new ConflictException('Name already exists.');
    try {
      const existing = await this.translations.findOne({ where: { name: trimmed } });
      if (existing) throw new ConflictException('Name already exists.');
      return await this.source.transaction(async (manager) => {
        const type = await manager.save(TypeEntity, {
          active: true,
          createdAt: new Date(),
          updatedAt: new Date(),
        });
        await manager.save(TypeTranslationEntity, {
          typeId: type.id,
          locale: DEFAULT_LOCALE,
          name: trimmed,
          createdAt: new Date(),
          updatedAt: new Date(),
        });
        const loaded = await manager.findOne(TypeEntity, {
          where: { id: type.id },
          relations: { translations: true },
        });
        if (!loaded) throw new ServiceUnavailableException('Types service unavailable.');
        return this.map(loaded);
      });
    } catch (error) {
      if (error instanceof ConflictException) throw error;
      throw new ServiceUnavailableException('Types service unavailable.');
    }
  }

  async update(id: string, locale: string, name: string) {
    const trimmed = name.trim();
    try {
      const type = await this.types.findOne({ where: { id }, relations: { translations: true } });
      if (!type) throw new NotFoundException('Not found.');
      const clash = await this.translations.createQueryBuilder('translation')
        .where('translation.name = :name', { name: trimmed })
        .andWhere('translation.type_id <> :id', { id })
        .getOne();
      if (clash) throw new ConflictException('Name already exists.');
      const translation = type.translations.find((item) => item.locale === locale);
      if (translation) {
        translation.name = trimmed;
        translation.updatedAt = new Date();
        await this.translations.save(translation);
      } else {
        await this.translations.save({
          typeId: id,
          locale,
          name: trimmed,
          createdAt: new Date(),
          updatedAt: new Date(),
        });
      }
      type.updatedAt = new Date();
      await this.types.save(type);
      const loaded = await this.types.findOne({ where: { id }, relations: { translations: true } });
      if (!loaded) throw new NotFoundException('Not found.');
      return this.map(loaded, locale);
    } catch (error) {
      if (error instanceof NotFoundException || error instanceof ConflictException) throw error;
      throw new ServiceUnavailableException('Types service unavailable.');
    }
  }

  async remove(id: string) {
    try {
      const type = await this.types.findOne({ where: { id } });
      if (!type) throw new NotFoundException('Not found.');
      await this.types.softRemove(type);
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      throw new ServiceUnavailableException('Types service unavailable.');
    }
  }

  async changeActive(id: string, value: string) {
    try {
      const type = await this.types.findOne({ where: { id } });
      if (!type) {
        return { type: 'error' as const, text: 'Something went wrong during the process.' };
      }
      type.active = value === 'true';
      type.updatedAt = new Date();
      await this.types.save(type);
      return {
        type: 'success' as const,
        text: value === 'true' ? 'Record activated successfully.' : 'Record deactivated successfully.',
      };
    } catch {
      return { type: 'error' as const, text: 'Something went wrong.' };
    }
  }

  private map(row: TypeEntity, preferredLocale = DEFAULT_LOCALE) {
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
