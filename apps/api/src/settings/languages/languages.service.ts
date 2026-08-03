import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import type { CreateLanguageDto, UpdateLanguageDto } from './dto/language.dto';
import { LanguageTranslationEntity } from './entities/language-translation.entity';
import { LanguageEntity } from './entities/language.entity';
import { resolveCrudListPage, type CrudListPageInput } from '../../common/pagination/crud-list-pagination';

const FALLBACK_LOCALE = 'ar';

@Injectable()
export class LanguagesService {
  constructor(
    private readonly source: DataSource,
    @InjectRepository(LanguageEntity) private readonly languages: Repository<LanguageEntity>,
    @InjectRepository(LanguageTranslationEntity)
    private readonly translations: Repository<LanguageTranslationEntity>,
  ) {}

  async list(query: CrudListPageInput = {}) {
    try {
      const page = resolveCrudListPage(query);
      const rows = await this.languages.createQueryBuilder('language')
        .leftJoinAndSelect('language.translations', 'translation')
        .orderBy('language.id', 'DESC')
        .skip(page.skip)
        .take(page.take)
        .getMany();
      return rows.map((row) => this.map(row));
    } catch {
      throw new ServiceUnavailableException('Languages service unavailable.');
    }
  }

  async create(body: CreateLanguageDto) {
    const trimmed = body.name.trim();
    if (!trimmed) throw new BadRequestException('name is invalid.');
    try {
      const existingCode = await this.languages.findOne({ where: { code: body.code } });
      if (existingCode) throw new ConflictException('code already exists.');

      const translationLocale = await this.resolveDefaultLanguageCode();
      return await this.source.transaction(async (manager) => {
        if (body.default) {
          await manager.createQueryBuilder()
            .update(LanguageEntity)
            .set({ isDefault: false, updatedAt: new Date() })
            .where('`default` = :flag', { flag: true })
            .execute();
        }
        const language = await manager.save(LanguageEntity, {
          code: body.code,
          image: body.image ?? null,
          rtl: Boolean(body.rtl),
          active: true,
          isDefault: Boolean(body.default),
          createdAt: new Date(),
          updatedAt: new Date(),
        });
        await manager.save(LanguageTranslationEntity, {
          languageId: language.id,
          locale: translationLocale,
          name: trimmed,
          createdAt: new Date(),
          updatedAt: new Date(),
        });
        const loaded = await manager.findOne(LanguageEntity, {
          where: { id: language.id },
          relations: { translations: true },
        });
        if (!loaded) throw new ServiceUnavailableException('Languages service unavailable.');
        return this.map(loaded, translationLocale);
      });
    } catch (error) {
      if (
        error instanceof ConflictException
        || error instanceof BadRequestException
        || error instanceof ServiceUnavailableException
      ) {
        throw error;
      }
      throw new ServiceUnavailableException('Languages service unavailable.');
    }
  }

  async update(id: string, body: UpdateLanguageDto) {
    const trimmed = body.name.trim();
    if (!trimmed) throw new BadRequestException('name is invalid.');
    try {
      const language = await this.languages.findOne({ where: { id }, relations: { translations: true } });
      if (!language) throw new NotFoundException('Not found.');

      // Mirror LanguageRequest: locale must exist as a languages.code
      const localeLanguage = await this.languages.findOne({ where: { code: body.locale } });
      if (!localeLanguage) throw new BadRequestException('locale is invalid.');

      const defaultLanguage = await this.languages.findOne({ where: { isDefault: true } });
      if (!body.default && defaultLanguage && String(defaultLanguage.id) === String(id)) {
        // Mirror DBLanguagesRepository::update — refuse clearing the sole default
        throw new ConflictException('Please choose another default language before changing this one.');
      }

      return await this.source.transaction(async (manager) => {
        if (body.default) {
          await manager.createQueryBuilder()
            .update(LanguageEntity)
            .set({ isDefault: false, updatedAt: new Date() })
            .where('id <> :id', { id })
            .execute();
        }
        language.rtl = Boolean(body.rtl);
        language.isDefault = Boolean(body.default);
        if (body.image !== undefined) {
          language.image = body.image;
        }
        language.updatedAt = new Date();
        await manager.save(LanguageEntity, language);

        const existing = language.translations.find((item) => item.locale === body.locale);
        if (existing) {
          existing.name = trimmed;
          existing.updatedAt = new Date();
          await manager.save(LanguageTranslationEntity, existing);
        } else {
          await manager.save(LanguageTranslationEntity, {
            languageId: id,
            locale: body.locale,
            name: trimmed,
            createdAt: new Date(),
            updatedAt: new Date(),
          });
        }

        const loaded = await manager.findOne(LanguageEntity, {
          where: { id },
          relations: { translations: true },
        });
        if (!loaded) throw new NotFoundException('Not found.');
        return this.map(loaded, body.locale);
      });
    } catch (error) {
      if (
        error instanceof NotFoundException
        || error instanceof ConflictException
        || error instanceof BadRequestException
      ) {
        throw error;
      }
      throw new ServiceUnavailableException('Languages service unavailable.');
    }
  }

  async remove(id: string) {
    try {
      const language = await this.languages.findOne({ where: { id } });
      if (!language) throw new NotFoundException('Not found.');
      // Nest has no session locale — protect default only (Laravel also blocks current locale)
      if (language.isDefault) {
        throw new ConflictException('You cannot delete the default or the current language.');
      }
      await this.languages.softRemove(language);
    } catch (error) {
      if (error instanceof NotFoundException || error instanceof ConflictException) throw error;
      throw new ServiceUnavailableException('Languages service unavailable.');
    }
  }

  async changeActive(id: string, value: string) {
    try {
      const language = await this.languages.findOne({ where: { id } });
      if (!language) {
        return { type: 'error' as const, text: 'Something went wrong during the process.' };
      }
      if (language.isDefault) {
        return {
          type: 'error' as const,
          text: 'You cannot deactivate the default or the current language.',
        };
      }
      language.active = value === 'true';
      language.updatedAt = new Date();
      await this.languages.save(language);
      return {
        type: 'success' as const,
        text: value === 'true' ? 'Record activated successfully.' : 'Record deactivated successfully.',
      };
    } catch {
      return { type: 'error' as const, text: 'Something went wrong.' };
    }
  }

  async changeRtl(id: string, value: string) {
    try {
      const language = await this.languages.findOne({ where: { id } });
      if (!language) {
        return { type: 'error' as const, text: 'Something went wrong during the process.' };
      }
      language.rtl = value === 'true';
      language.updatedAt = new Date();
      await this.languages.save(language);
      return { type: 'success' as const, text: 'RTL toggle successfully.' };
    } catch {
      return { type: 'error' as const, text: 'Something went wrong.' };
    }
  }

  private async resolveDefaultLanguageCode(): Promise<string> {
    const defaultLanguage = await this.languages.findOne({ where: { isDefault: true } });
    return defaultLanguage?.code ?? FALLBACK_LOCALE;
  }

  private map(row: LanguageEntity, preferredLocale = FALLBACK_LOCALE) {
    const translation = row.translations.find((item) => item.locale === preferredLocale)
      ?? row.translations[0];
    return {
      id: String(row.id),
      code: row.code,
      name: translation?.name ?? '',
      image: row.image,
      rtl: Boolean(row.rtl),
      active: Boolean(row.active),
      default: Boolean(row.isDefault),
      locale: translation?.locale ?? preferredLocale,
    };
  }
}
