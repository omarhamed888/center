import {
  BadRequestException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import {
  OPERATIONAL_AUDIT_TYPES,
  OperationalAuditService,
  type OperationalAuditContext,
} from '../../operational-audit/operational-audit.service';
import { ExpenseTypeEntity } from '../../settings/expense-types/entities/expense-type.entity';
import { ExpenseTypeTranslationEntity } from '../../settings/expense-types/entities/expense-type-translation.entity';
import type { CreateExpenseDto, UpdateExpenseDto } from './dto/expense.dto';
import { FinanceEntity } from './entities/finance.entity';
import { resolveCrudListPage, type CrudListPageInput } from '../../common/pagination/crud-list-pagination';

const DEFAULT_LOCALE = 'ar';

@Injectable()
export class ExpensesService {
  constructor(
    private readonly source: DataSource,
    private readonly operationalAudit: OperationalAuditService,
    @InjectRepository(FinanceEntity) private readonly finances: Repository<FinanceEntity>,
    @InjectRepository(ExpenseTypeEntity)
    private readonly expenseTypes: Repository<ExpenseTypeEntity>,
    @InjectRepository(ExpenseTypeTranslationEntity)
    private readonly expenseTypeTranslations: Repository<ExpenseTypeTranslationEntity>,
  ) {}

  async listExpenseTypeOptions() {
    try {
      const rows = await this.expenseTypes.createQueryBuilder('expenseType')
        .leftJoinAndSelect('expenseType.translations', 'translation')
        .where('expenseType.active = :active', { active: true })
        .orderBy('expenseType.id', 'ASC')
        .getMany();
      return rows.map((row) => {
        const translation = row.translations.find((item) => item.locale === DEFAULT_LOCALE)
          ?? row.translations[0];
        return { value: String(row.id), label: translation?.name ?? String(row.id) };
      });
    } catch {
      throw new ServiceUnavailableException('Expense type options unavailable.');
    }
  }

  async createExpenseTypeOption(name: string) {
    const trimmed = name.trim();
    if (!trimmed) throw new BadRequestException('expense type name is required.');
    try {
      const duplicate = await this.expenseTypeTranslations.findOne({ where: { name: trimmed } });
      if (duplicate) {
        const existing = await this.expenseTypes.findOne({
          where: { id: duplicate.expensesTypeId },
        });
        if (existing) return { value: String(existing.id), label: trimmed };
      }
      return await this.source.transaction(async (manager) => {
        const now = new Date();
        const type = await manager.save(ExpenseTypeEntity, {
          active: true,
          createdAt: now,
          updatedAt: now,
        });
        await manager.save(ExpenseTypeTranslationEntity, {
          expensesTypeId: String(type.id),
          locale: DEFAULT_LOCALE,
          name: trimmed,
          createdAt: now,
          updatedAt: now,
        });
        return { value: String(type.id), label: trimmed };
      });
    } catch (error) {
      if (error instanceof BadRequestException) throw error;
      throw new ServiceUnavailableException('Expense type options unavailable.');
    }
  }

  async list(query: CrudListPageInput = {}, preferredLocale = DEFAULT_LOCALE) {
    try {
      const page = resolveCrudListPage(query);
      const rows = await this.finances
        .createQueryBuilder('finance')
        .leftJoin(
          'expenses_type_translations',
          'ett',
          'ett.expenses_type_id = finance.expenses_type_id AND ett.locale = :locale',
          { locale: preferredLocale },
        )
        .select('finance.id', 'id')
        .addSelect('finance.expenses_type_id', 'expenses_type_id')
        .addSelect('finance.value', 'value')
        .addSelect('finance.note', 'note')
        .addSelect('finance.finance_date', 'finance_date')
        .addSelect('ett.name', 'expenses_type_name')
        .orderBy('finance.id', 'DESC')
        .skip(page.skip)
        .take(page.take)
        .getRawMany<{
          id: string;
          expenses_type_id: string | null;
          value: string | null;
          note: string | null;
          finance_date: string | Date | null;
          expenses_type_name: string | null;
        }>();

      return rows.map((row) => this.mapRaw(row, preferredLocale));
    } catch {
      throw new ServiceUnavailableException('Expenses service unavailable.');
    }
  }

  async show(id: string, preferredLocale = DEFAULT_LOCALE) {
    try {
      const finance = await this.finances.findOne({ where: { id } });
      if (!finance) throw new NotFoundException('Not found.');
      return this.mapEntity(finance, preferredLocale);
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      throw new ServiceUnavailableException('Expenses service unavailable.');
    }
  }

  async create(body: CreateExpenseDto, context: OperationalAuditContext) {
    try {
      await this.assertExpenseTypeExists(body.expenses_type_id);
      const now = new Date();
      const financeDate = body.finance_date && body.finance_date !== ''
        ? body.finance_date
        : this.todayDateString(now);
      const saved = await this.source.transaction(async (manager) => {
        const finance = await manager.save(FinanceEntity, {
          expensesTypeId: body.expenses_type_id,
          value: this.formatValue(body.value),
          note: body.note ?? null,
          financeDate,
          createdAt: now,
          updatedAt: now,
        });
        await this.operationalAudit.append(manager, {
          context,
          event: 'created',
          auditableType: OPERATIONAL_AUDIT_TYPES.finance,
          auditableId: String(finance.id),
          newValues: this.auditValues(finance),
        });
        return finance;
      });
      return this.mapEntity(saved);
    } catch (error) {
      if (error instanceof BadRequestException) throw error;
      throw new ServiceUnavailableException('Expenses service unavailable.');
    }
  }

  async update(id: string, body: UpdateExpenseDto, context: OperationalAuditContext) {
    try {
      await this.assertExpenseTypeExists(body.expenses_type_id);
      const saved = await this.source.transaction(async (manager) => {
        const finance = await manager.findOne(FinanceEntity, { where: { id } });
        if (!finance) throw new NotFoundException('Not found.');
        const oldValues = this.auditValues(finance);
        finance.expensesTypeId = body.expenses_type_id;
        finance.value = this.formatValue(body.value);
        finance.note = body.note ?? null;
        if (body.finance_date !== undefined && body.finance_date !== null && body.finance_date !== '') {
          finance.financeDate = body.finance_date;
        }
        finance.updatedAt = new Date();
        const updated = await manager.save(FinanceEntity, finance);
        await this.operationalAudit.append(manager, {
          context,
          event: 'updated',
          auditableType: OPERATIONAL_AUDIT_TYPES.finance,
          auditableId: String(updated.id),
          oldValues,
          newValues: this.auditValues(updated),
        });
        return updated;
      });
      return this.mapEntity(saved);
    } catch (error) {
      if (error instanceof NotFoundException || error instanceof BadRequestException) throw error;
      throw new ServiceUnavailableException('Expenses service unavailable.');
    }
  }

  async remove(id: string, context: OperationalAuditContext) {
    try {
      await this.source.transaction(async (manager) => {
        const finance = await manager.findOne(FinanceEntity, { where: { id } });
        if (!finance) throw new NotFoundException('Not found.');
        await manager.softDelete(FinanceEntity, { id });
        await this.operationalAudit.append(manager, {
          context,
          event: 'deleted',
          auditableType: OPERATIONAL_AUDIT_TYPES.finance,
          auditableId: String(finance.id),
          oldValues: this.auditValues(finance),
        });
      });
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      throw new ServiceUnavailableException('Expenses service unavailable.');
    }
  }

  private async assertExpenseTypeExists(id: string) {
    const expenseType = await this.expenseTypes.findOne({ where: { id } });
    if (!expenseType) throw new BadRequestException('expenses_type_id is invalid.');
  }

  formatValue(value: number): string {
    return Number(value).toFixed(2);
  }

  todayDateString(now = new Date()): string {
    const year = now.getUTCFullYear();
    const month = String(now.getUTCMonth() + 1).padStart(2, '0');
    const day = String(now.getUTCDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  private auditValues(finance: FinanceEntity): Record<string, unknown> {
    return {
      expenses_type_id: finance.expensesTypeId,
      value: finance.value,
      note: finance.note,
      finance_date: this.normalizeDate(finance.financeDate),
      deleted_at: finance.deletedAt?.toISOString() ?? null,
    };
  }

  private async mapEntity(finance: FinanceEntity, preferredLocale = DEFAULT_LOCALE) {
    let expensesTypeName = '-';
    if (finance.expensesTypeId) {
      const rows = await this.finances.manager.query(
        `SELECT name FROM expenses_type_translations
         WHERE expenses_type_id = ? AND locale = ? LIMIT 1`,
        [finance.expensesTypeId, preferredLocale],
      ) as Array<{ name: string }>;
      expensesTypeName = rows[0]?.name ?? '-';
    }
    return {
      id: String(finance.id),
      expenses_type_id: finance.expensesTypeId === null ? null : String(finance.expensesTypeId),
      expenses_type_name: expensesTypeName,
      value: finance.value === null ? null : Number(finance.value),
      note: finance.note,
      finance_date: this.normalizeDate(finance.financeDate),
      locale: preferredLocale,
    };
  }

  private mapRaw(
    row: {
      id: string;
      expenses_type_id: string | null;
      value: string | null;
      note: string | null;
      finance_date: string | Date | null;
      expenses_type_name: string | null;
    },
    preferredLocale: string,
  ) {
    return {
      id: String(row.id),
      expenses_type_id: row.expenses_type_id === null ? null : String(row.expenses_type_id),
      expenses_type_name: row.expenses_type_name ?? '-',
      value: row.value === null ? null : Number(row.value),
      note: row.note,
      finance_date: this.normalizeDate(row.finance_date),
      locale: preferredLocale,
    };
  }

  private normalizeDate(value: string | Date | null): string | null {
    if (value == null) return null;
    if (typeof value === 'string') return value.slice(0, 10);
    return this.todayDateString(value);
  }
}
