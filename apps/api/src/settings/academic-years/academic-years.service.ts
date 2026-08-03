import { BadRequestException, ConflictException, Injectable, NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { AcademicYearEntity } from './entities/academic-year.entity';
import { AcademicYearTranslationEntity } from './entities/academic-year-translation.entity';
import { resolveCrudListPage, type CrudListPageInput } from '../../common/pagination/crud-list-pagination';

const DEFAULT_LOCALE = 'ar';

@Injectable()
export class AcademicYearsService {
  constructor(
    private readonly source: DataSource,
    @InjectRepository(AcademicYearEntity) private readonly academicYears: Repository<AcademicYearEntity>,
    @InjectRepository(AcademicYearTranslationEntity) private readonly translations: Repository<AcademicYearTranslationEntity>,
  ) {}

  async list(query: CrudListPageInput = {}) {
    try {
      const page = resolveCrudListPage(query);
      const rows = await this.academicYears.createQueryBuilder('academicYear')
        .leftJoinAndSelect('academicYear.translations', 'translation')
        .orderBy('academicYear.id', 'DESC')
        .skip(page.skip)
        .take(page.take)
        .getMany();
      return rows.map((row) => this.map(row));
    } catch {
      throw new ServiceUnavailableException('Academic years service unavailable.');
    }
  }

  async create(name: string, startDate: string, endDate: string) {
    const trimmed = name.trim();
    const start = this.normalizeDate(startDate);
    const end = this.normalizeDate(endDate);
    this.assertDateOrder(start, end);
    try {
      if (await this.hasPeriodConflict(start, end)) {
        throw new ConflictException('There is a conflict with an existing period.');
      }
      return await this.source.transaction(async (manager) => {
        const academicYear = await manager.save(AcademicYearEntity, {
          active: true,
          startDate: start,
          endDate: end,
          createdAt: new Date(),
          updatedAt: new Date(),
        });
        await manager.save(AcademicYearTranslationEntity, {
          academicYearId: academicYear.id,
          locale: DEFAULT_LOCALE,
          name: trimmed,
          createdAt: new Date(),
          updatedAt: new Date(),
        });
        const loaded = await manager.findOne(AcademicYearEntity, {
          where: { id: academicYear.id },
          relations: { translations: true },
        });
        if (!loaded) throw new ServiceUnavailableException('Academic years service unavailable.');
        return this.map(loaded);
      });
    } catch (error) {
      if (error instanceof ConflictException || error instanceof BadRequestException) throw error;
      throw new ServiceUnavailableException('Academic years service unavailable.');
    }
  }

  async update(id: string, locale: string, name: string, startDate: string, endDate: string) {
    const trimmed = name.trim();
    const start = this.normalizeDate(startDate);
    const end = this.normalizeDate(endDate);
    this.assertDateOrder(start, end);
    try {
      const academicYear = await this.academicYears.findOne({ where: { id }, relations: { translations: true } });
      if (!academicYear) throw new NotFoundException('Not found.');
      if (await this.hasPeriodConflict(start, end, id)) {
        throw new ConflictException('There is a conflict with an existing period.');
      }
      const translation = academicYear.translations.find((item) => item.locale === locale);
      if (translation) {
        translation.name = trimmed;
        translation.updatedAt = new Date();
        await this.translations.save(translation);
      } else {
        await this.translations.save({
          academicYearId: id,
          locale,
          name: trimmed,
          createdAt: new Date(),
          updatedAt: new Date(),
        });
      }
      academicYear.startDate = start;
      academicYear.endDate = end;
      academicYear.updatedAt = new Date();
      await this.academicYears.save(academicYear);
      const loaded = await this.academicYears.findOne({ where: { id }, relations: { translations: true } });
      if (!loaded) throw new NotFoundException('Not found.');
      return this.map(loaded, locale);
    } catch (error) {
      if (
        error instanceof NotFoundException
        || error instanceof ConflictException
        || error instanceof BadRequestException
      ) throw error;
      throw new ServiceUnavailableException('Academic years service unavailable.');
    }
  }

  async remove(id: string) {
    try {
      const academicYear = await this.academicYears.findOne({ where: { id } });
      if (!academicYear) throw new NotFoundException('Not found.');
      await this.academicYears.softRemove(academicYear);
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      throw new ServiceUnavailableException('Academic years service unavailable.');
    }
  }

  async changeActive(id: string, value: string) {
    try {
      const academicYear = await this.academicYears.findOne({ where: { id } });
      if (!academicYear) {
        return { type: 'error' as const, text: 'Something went wrong during the process.' };
      }
      academicYear.active = value === 'true';
      academicYear.updatedAt = new Date();
      await this.academicYears.save(academicYear);
      return {
        type: 'success' as const,
        text: value === 'true' ? 'Record activated successfully.' : 'Record deactivated successfully.',
      };
    } catch {
      return { type: 'error' as const, text: 'Something went wrong.' };
    }
  }

  private async hasPeriodConflict(startDate: string, endDate: string, excludeId?: string): Promise<boolean> {
    // Mirror Laravel UniquAcademicYear: overlapping start/end ranges conflict.
    const builder = this.academicYears.createQueryBuilder('academicYear')
      .where(`(
        (academicYear.start_date BETWEEN :startDate AND :endDate)
        OR (academicYear.end_date BETWEEN :startDate AND :endDate)
        OR (academicYear.start_date <= :startDate AND academicYear.end_date >= :endDate)
      )`, { startDate, endDate });

    if (excludeId) {
      builder.andWhere('academicYear.id <> :excludeId', { excludeId });
    }

    return (await builder.getCount()) > 0;
  }

  private assertDateOrder(startDate: string, endDate: string): void {
    if (startDate >= endDate) {
      throw new BadRequestException('start_date must be before end_date.');
    }
  }

  private normalizeDate(value: string): string {
    return value.slice(0, 10);
  }

  private map(row: AcademicYearEntity, preferredLocale = DEFAULT_LOCALE) {
    const translation = row.translations.find((item) => item.locale === preferredLocale)
      ?? row.translations[0];
    return {
      id: String(row.id),
      name: translation?.name ?? '',
      start_date: this.normalizeDate(String(row.startDate)),
      end_date: this.normalizeDate(String(row.endDate)),
      active: Boolean(row.active),
      locale: translation?.locale ?? preferredLocale,
    };
  }
}
