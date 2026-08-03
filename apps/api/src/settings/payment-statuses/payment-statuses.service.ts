import { ConflictException, Injectable, NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { PaymentStatusEntity } from './entities/payment-status.entity';
import { PaymentStatusTranslationEntity } from './entities/payment-status-translation.entity';
import { resolveCrudListPage, type CrudListPageInput } from '../../common/pagination/crud-list-pagination';

const DEFAULT_LOCALE = 'ar';

@Injectable()
export class PaymentStatusesService {
  constructor(
    private readonly source: DataSource,
    @InjectRepository(PaymentStatusEntity) private readonly statuses: Repository<PaymentStatusEntity>,
    @InjectRepository(PaymentStatusTranslationEntity)
    private readonly translations: Repository<PaymentStatusTranslationEntity>,
  ) {}

  async list(query: CrudListPageInput = {}) {
    try {
      const page = resolveCrudListPage(query);
      const rows = await this.statuses.createQueryBuilder('status')
        .leftJoinAndSelect('status.translations', 'translation')
        .orderBy('status.id', 'DESC')
        .skip(page.skip)
        .take(page.take)
        .getMany();
      return rows.map((row) => this.map(row));
    } catch {
      throw new ServiceUnavailableException('Payment statuses service unavailable.');
    }
  }

  async create(name: string, color: string) {
    const trimmed = name.trim();
    const trimmedColor = color.trim();
    if (!trimmed) throw new ConflictException('Name already exists.');
    if (!trimmedColor) throw new ConflictException('Color already exists.');
    try {
      // Mirror Laravel PaymentStatusRequest: unique on payment_status_translations.name
      const existingName = await this.translations.findOne({ where: { name: trimmed } });
      if (existingName) throw new ConflictException('Name already exists.');
      // Mirror Laravel PaymentStatusRequest: unique on payment_statuses.color
      const existingColor = await this.statuses.findOne({ where: { color: trimmedColor } });
      if (existingColor) throw new ConflictException('Color already exists.');
      return await this.source.transaction(async (manager) => {
        const status = await manager.save(PaymentStatusEntity, {
          active: true,
          color: trimmedColor,
          createdAt: new Date(),
          updatedAt: new Date(),
        });
        await manager.save(PaymentStatusTranslationEntity, {
          paymentStatusId: status.id,
          locale: DEFAULT_LOCALE,
          name: trimmed,
          createdAt: new Date(),
          updatedAt: new Date(),
        });
        const loaded = await manager.findOne(PaymentStatusEntity, {
          where: { id: status.id },
          relations: { translations: true },
        });
        if (!loaded) throw new ServiceUnavailableException('Payment statuses service unavailable.');
        return this.map(loaded);
      });
    } catch (error) {
      if (error instanceof ConflictException) throw error;
      throw new ServiceUnavailableException('Payment statuses service unavailable.');
    }
  }

  async update(id: string, locale: string, name: string, color: string) {
    const trimmed = name.trim();
    const trimmedColor = color.trim();
    try {
      const status = await this.statuses.findOne({ where: { id }, relations: { translations: true } });
      if (!status) throw new NotFoundException('Not found.');
      // Mirror Laravel unique:payment_status_translations ignore payment_status_id
      const nameClash = await this.translations.createQueryBuilder('translation')
        .where('translation.name = :name', { name: trimmed })
        .andWhere('translation.payment_status_id <> :id', { id })
        .getOne();
      if (nameClash) throw new ConflictException('Name already exists.');
      // Mirror Laravel unique:payment_statuses ignore id
      const colorClash = await this.statuses.createQueryBuilder('status')
        .where('status.color = :color', { color: trimmedColor })
        .andWhere('status.id <> :id', { id })
        .getOne();
      if (colorClash) throw new ConflictException('Color already exists.');
      const translation = status.translations.find((item) => item.locale === locale);
      if (translation) {
        translation.name = trimmed;
        translation.updatedAt = new Date();
        await this.translations.save(translation);
      } else {
        await this.translations.save({
          paymentStatusId: id,
          locale,
          name: trimmed,
          createdAt: new Date(),
          updatedAt: new Date(),
        });
      }
      status.color = trimmedColor;
      status.updatedAt = new Date();
      await this.statuses.save(status);
      const loaded = await this.statuses.findOne({ where: { id }, relations: { translations: true } });
      if (!loaded) throw new NotFoundException('Not found.');
      return this.map(loaded, locale);
    } catch (error) {
      if (error instanceof NotFoundException || error instanceof ConflictException) throw error;
      throw new ServiceUnavailableException('Payment statuses service unavailable.');
    }
  }

  async remove(id: string) {
    try {
      const status = await this.statuses.findOne({ where: { id } });
      if (!status) throw new NotFoundException('Not found.');
      await this.statuses.softRemove(status);
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      throw new ServiceUnavailableException('Payment statuses service unavailable.');
    }
  }

  async changeActive(id: string, value: string) {
    try {
      const status = await this.statuses.findOne({ where: { id } });
      if (!status) {
        return { type: 'error' as const, text: 'Something went wrong during the process.' };
      }
      status.active = value === 'true';
      status.updatedAt = new Date();
      await this.statuses.save(status);
      return {
        type: 'success' as const,
        text: value === 'true' ? 'Record activated successfully.' : 'Record deactivated successfully.',
      };
    } catch {
      return { type: 'error' as const, text: 'Something went wrong.' };
    }
  }

  private map(row: PaymentStatusEntity, preferredLocale = DEFAULT_LOCALE) {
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
