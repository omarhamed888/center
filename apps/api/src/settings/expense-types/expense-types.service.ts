import { ConflictException, Injectable, NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { ExpenseTypeEntity } from './entities/expense-type.entity';
import { ExpenseTypeTranslationEntity } from './entities/expense-type-translation.entity';
import { resolveCrudListPage, type CrudListPageInput } from '../../common/pagination/crud-list-pagination';

const DEFAULT_LOCALE = 'ar';

@Injectable()
export class ExpenseTypesService {
  constructor(
    private readonly source: DataSource,
    @InjectRepository(ExpenseTypeEntity) private readonly expenseTypes: Repository<ExpenseTypeEntity>,
    @InjectRepository(ExpenseTypeTranslationEntity)
    private readonly translations: Repository<ExpenseTypeTranslationEntity>,
  ) {}

  async list(query: CrudListPageInput = {}) {
    try {
      const page = resolveCrudListPage(query);
      const rows = await this.expenseTypes.createQueryBuilder('expenseType')
        .leftJoinAndSelect('expenseType.translations', 'translation')
        .orderBy('expenseType.id', 'DESC')
        .skip(page.skip)
        .take(page.take)
        .getMany();
      return rows.map((row) => this.map(row));
    } catch {
      throw new ServiceUnavailableException('Expense types service unavailable.');
    }
  }

  async create(name: string) {
    const trimmed = name.trim();
    if (!trimmed) throw new ConflictException('Name already exists.');
    try {
      const existing = await this.translations.findOne({ where: { name: trimmed } });
      if (existing) throw new ConflictException('Name already exists.');
      return await this.source.transaction(async (manager) => {
        const expenseType = await manager.save(ExpenseTypeEntity, {
          active: true,
          createdAt: new Date(),
          updatedAt: new Date(),
        });
        await manager.save(ExpenseTypeTranslationEntity, {
          expensesTypeId: expenseType.id,
          locale: DEFAULT_LOCALE,
          name: trimmed,
          createdAt: new Date(),
          updatedAt: new Date(),
        });
        const loaded = await manager.findOne(ExpenseTypeEntity, {
          where: { id: expenseType.id },
          relations: { translations: true },
        });
        if (!loaded) throw new ServiceUnavailableException('Expense types service unavailable.');
        return this.map(loaded);
      });
    } catch (error) {
      if (error instanceof ConflictException) throw error;
      throw new ServiceUnavailableException('Expense types service unavailable.');
    }
  }

  async update(id: string, locale: string, name: string) {
    const trimmed = name.trim();
    try {
      const expenseType = await this.expenseTypes.findOne({
        where: { id },
        relations: { translations: true },
      });
      if (!expenseType) throw new NotFoundException('Not found.');
      const clash = await this.translations.createQueryBuilder('translation')
        .where('translation.name = :name', { name: trimmed })
        .andWhere('translation.expenses_type_id <> :id', { id })
        .getOne();
      if (clash) throw new ConflictException('Name already exists.');
      const translation = expenseType.translations.find((item) => item.locale === locale);
      if (translation) {
        translation.name = trimmed;
        translation.updatedAt = new Date();
        await this.translations.save(translation);
      } else {
        await this.translations.save({
          expensesTypeId: id,
          locale,
          name: trimmed,
          createdAt: new Date(),
          updatedAt: new Date(),
        });
      }
      expenseType.updatedAt = new Date();
      await this.expenseTypes.save(expenseType);
      const loaded = await this.expenseTypes.findOne({
        where: { id },
        relations: { translations: true },
      });
      if (!loaded) throw new NotFoundException('Not found.');
      return this.map(loaded, locale);
    } catch (error) {
      if (error instanceof NotFoundException || error instanceof ConflictException) throw error;
      throw new ServiceUnavailableException('Expense types service unavailable.');
    }
  }

  async remove(id: string) {
    try {
      const expenseType = await this.expenseTypes.findOne({ where: { id } });
      if (!expenseType) throw new NotFoundException('Not found.');
      await this.expenseTypes.softRemove(expenseType);
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      throw new ServiceUnavailableException('Expense types service unavailable.');
    }
  }

  async changeActive(id: string, value: string) {
    try {
      const expenseType = await this.expenseTypes.findOne({ where: { id } });
      if (!expenseType) {
        return { type: 'error' as const, text: 'Something went wrong during the process.' };
      }
      expenseType.active = value === 'true';
      expenseType.updatedAt = new Date();
      await this.expenseTypes.save(expenseType);
      return {
        type: 'success' as const,
        text: value === 'true' ? 'Record activated successfully.' : 'Record deactivated successfully.',
      };
    } catch {
      return { type: 'error' as const, text: 'Something went wrong.' };
    }
  }

  private map(row: ExpenseTypeEntity, preferredLocale = DEFAULT_LOCALE) {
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
