import { BadRequestException, ConflictException, Injectable, NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { SubjectEntity } from './entities/subject.entity';
import { SubjectTranslationEntity } from './entities/subject-translation.entity';
import { resolveCrudListPage, type CrudListPageInput } from '../../common/pagination/crud-list-pagination';
import { loadLocaleNames } from '../../common/enrichment/locale-name-lookup';

const DEFAULT_LOCALE = 'ar';

@Injectable()
export class SubjectsService {
  constructor(
    private readonly source: DataSource,
    @InjectRepository(SubjectEntity) private readonly subjects: Repository<SubjectEntity>,
    @InjectRepository(SubjectTranslationEntity) private readonly translations: Repository<SubjectTranslationEntity>,
  ) {}

  async list(query: CrudListPageInput = {}) {
    try {
      const page = resolveCrudListPage(query);
      const rows = await this.subjects.createQueryBuilder('subject')
        .leftJoinAndSelect('subject.translations', 'translation')
        .orderBy('subject.id', 'DESC')
        .skip(page.skip)
        .take(page.take)
        .getMany();
      const departmentNames = await loadLocaleNames(
        this.source,
        'department',
        rows.map((row) => row.departmentId),
        DEFAULT_LOCALE,
      );
      return rows.map((row) => this.map(row, DEFAULT_LOCALE, departmentNames));
    } catch {
      throw new ServiceUnavailableException('Subjects service unavailable.');
    }
  }

  async create(name: string, departmentId?: string | null) {
    const trimmed = name.trim();
    if (!trimmed) throw new ConflictException('Name already exists.');
    const resolvedDepartmentId = await this.resolveDepartmentId(departmentId);
    try {
      // Mirror Laravel SubjectRequest: unique on subject_translations.name
      const existing = await this.translations.findOne({ where: { name: trimmed } });
      if (existing) throw new ConflictException('Name already exists.');
      return await this.source.transaction(async (manager) => {
        const subject = await manager.save(SubjectEntity, {
          active: true,
          departmentId: resolvedDepartmentId,
          finalGrade: 0,
          gradingType: 'absolute',
          createdAt: new Date(),
          updatedAt: new Date(),
        });
        await manager.save(SubjectTranslationEntity, {
          subjectId: subject.id,
          locale: DEFAULT_LOCALE,
          name: trimmed,
          createdAt: new Date(),
          updatedAt: new Date(),
        });
        const loaded = await manager.findOne(SubjectEntity, {
          where: { id: subject.id },
          relations: { translations: true },
        });
        if (!loaded) throw new ServiceUnavailableException('Subjects service unavailable.');
        return this.mapWithDepartmentName(loaded);
      });
    } catch (error) {
      if (error instanceof ConflictException || error instanceof BadRequestException) throw error;
      throw new ServiceUnavailableException('Subjects service unavailable.');
    }
  }

  async update(id: string, locale: string, name: string, departmentId?: string | null) {
    const trimmed = name.trim();
    const resolvedDepartmentId = await this.resolveDepartmentId(departmentId, true);
    try {
      const subject = await this.subjects.findOne({ where: { id }, relations: { translations: true } });
      if (!subject) throw new NotFoundException('Not found.');
      // Mirror Laravel unique:subject_translations ignore subject_id
      const clash = await this.translations.createQueryBuilder('translation')
        .where('translation.name = :name', { name: trimmed })
        .andWhere('translation.subject_id <> :id', { id })
        .getOne();
      if (clash) throw new ConflictException('Name already exists.');
      const translation = subject.translations.find((item) => item.locale === locale);
      if (translation) {
        translation.name = trimmed;
        translation.updatedAt = new Date();
        await this.translations.save(translation);
      } else {
        await this.translations.save({
          subjectId: id,
          locale,
          name: trimmed,
          createdAt: new Date(),
          updatedAt: new Date(),
        });
      }
      if (resolvedDepartmentId !== undefined) {
        subject.departmentId = resolvedDepartmentId;
      }
      subject.updatedAt = new Date();
      await this.subjects.save(subject);
      const loaded = await this.subjects.findOne({ where: { id }, relations: { translations: true } });
      if (!loaded) throw new NotFoundException('Not found.');
      return this.mapWithDepartmentName(loaded, locale);
    } catch (error) {
      if (
        error instanceof NotFoundException
        || error instanceof ConflictException
        || error instanceof BadRequestException
      ) throw error;
      throw new ServiceUnavailableException('Subjects service unavailable.');
    }
  }

  async remove(id: string) {
    try {
      const subject = await this.subjects.findOne({ where: { id } });
      if (!subject) throw new NotFoundException('Not found.');
      await this.subjects.softRemove(subject);
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      throw new ServiceUnavailableException('Subjects service unavailable.');
    }
  }

  async changeActive(id: string, value: string) {
    try {
      const subject = await this.subjects.findOne({ where: { id } });
      if (!subject) {
        return { type: 'error' as const, text: 'Something went wrong during the process.' };
      }
      subject.active = value === 'true';
      subject.updatedAt = new Date();
      await this.subjects.save(subject);
      return {
        type: 'success' as const,
        text: value === 'true' ? 'Record activated successfully.' : 'Record deactivated successfully.',
      };
    } catch {
      return { type: 'error' as const, text: 'Something went wrong.' };
    }
  }

  /**
   * @param allowOmit When true, undefined means leave department_id unchanged (update body omitted the field).
   */
  private async resolveDepartmentId(
    departmentId: string | null | undefined,
    allowOmit = false,
  ): Promise<string | null | undefined> {
    if (departmentId === undefined) return allowOmit ? undefined : null;
    if (departmentId === null || departmentId === '') return null;
    try {
      const rows = await this.source.query(
        'SELECT id FROM departments WHERE id = ? AND deleted_at IS NULL LIMIT 1',
        [departmentId],
      ) as Array<{ id: string }>;
      if (!rows.length) throw new BadRequestException('department_id is invalid.');
      return String(rows[0].id);
    } catch (error) {
      if (error instanceof BadRequestException) throw error;
      throw new ServiceUnavailableException('Subjects service unavailable.');
    }
  }

  private async mapWithDepartmentName(row: SubjectEntity, preferredLocale = DEFAULT_LOCALE) {
    const departmentNames = await loadLocaleNames(
      this.source,
      'department',
      [row.departmentId],
      preferredLocale,
    );
    return this.map(row, preferredLocale, departmentNames);
  }

  private map(
    row: SubjectEntity,
    preferredLocale = DEFAULT_LOCALE,
    departmentNames: Map<string, string> = new Map(),
  ) {
    const translation = row.translations.find((item) => item.locale === preferredLocale)
      ?? row.translations[0];
    const departmentId = row.departmentId == null ? null : String(row.departmentId);
    return {
      id: String(row.id),
      name: translation?.name ?? '',
      department_id: departmentId,
      department_name: departmentId == null ? null : (departmentNames.get(departmentId) ?? null),
      active: Boolean(row.active),
      locale: translation?.locale ?? preferredLocale,
    };
  }
}
