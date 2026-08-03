import { ConflictException, Injectable, NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { DepartmentEntity } from './entities/department.entity';
import { DepartmentTranslationEntity } from './entities/department-translation.entity';
import { resolveCrudListPage, type CrudListPageInput } from '../../common/pagination/crud-list-pagination';

const DEFAULT_LOCALE = 'ar';

@Injectable()
export class DepartmentsService {
  constructor(
    private readonly source: DataSource,
    @InjectRepository(DepartmentEntity) private readonly departments: Repository<DepartmentEntity>,
    @InjectRepository(DepartmentTranslationEntity) private readonly translations: Repository<DepartmentTranslationEntity>,
  ) {}

  async list(query: CrudListPageInput = {}) {
    try {
      const page = resolveCrudListPage(query);
      const rows = await this.departments.createQueryBuilder('department')
        .leftJoinAndSelect('department.translations', 'translation')
        .orderBy('department.id', 'DESC')
        .skip(page.skip)
        .take(page.take)
        .getMany();
      return rows.map((row) => this.map(row));
    } catch {
      throw new ServiceUnavailableException('Departments service unavailable.');
    }
  }

  async create(name: string) {
    const trimmed = name.trim();
    if (!trimmed) throw new ConflictException('Name already exists.');
    try {
      const existing = await this.translations.findOne({ where: { name: trimmed } });
      if (existing) throw new ConflictException('Name already exists.');
      return await this.source.transaction(async (manager) => {
        const department = await manager.save(DepartmentEntity, {
          active: true,
          createdAt: new Date(),
          updatedAt: new Date(),
        });
        await manager.save(DepartmentTranslationEntity, {
          departmentId: department.id,
          locale: DEFAULT_LOCALE,
          name: trimmed,
          createdAt: new Date(),
          updatedAt: new Date(),
        });
        const loaded = await manager.findOne(DepartmentEntity, {
          where: { id: department.id },
          relations: { translations: true },
        });
        if (!loaded) throw new ServiceUnavailableException('Departments service unavailable.');
        return this.map(loaded);
      });
    } catch (error) {
      if (error instanceof ConflictException) throw error;
      throw new ServiceUnavailableException('Departments service unavailable.');
    }
  }

  async update(id: string, locale: string, name: string) {
    const trimmed = name.trim();
    try {
      const department = await this.departments.findOne({ where: { id }, relations: { translations: true } });
      if (!department) throw new NotFoundException('Not found.');
      const clash = await this.translations.createQueryBuilder('translation')
        .where('translation.name = :name', { name: trimmed })
        .andWhere('translation.department_id <> :id', { id })
        .getOne();
      if (clash) throw new ConflictException('Name already exists.');
      const translation = department.translations.find((item) => item.locale === locale);
      if (translation) {
        translation.name = trimmed;
        translation.updatedAt = new Date();
        await this.translations.save(translation);
      } else {
        await this.translations.save({
          departmentId: id,
          locale,
          name: trimmed,
          createdAt: new Date(),
          updatedAt: new Date(),
        });
      }
      department.updatedAt = new Date();
      await this.departments.save(department);
      const loaded = await this.departments.findOne({ where: { id }, relations: { translations: true } });
      if (!loaded) throw new NotFoundException('Not found.');
      return this.map(loaded, locale);
    } catch (error) {
      if (error instanceof NotFoundException || error instanceof ConflictException) throw error;
      throw new ServiceUnavailableException('Departments service unavailable.');
    }
  }

  async remove(id: string) {
    try {
      const department = await this.departments.findOne({ where: { id } });
      if (!department) throw new NotFoundException('Not found.');
      await this.departments.softRemove(department);
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      throw new ServiceUnavailableException('Departments service unavailable.');
    }
  }

  async changeActive(id: string, value: string) {
    try {
      const department = await this.departments.findOne({ where: { id } });
      if (!department) {
        return { type: 'error' as const, text: 'Something went wrong during the process.' };
      }
      department.active = value === 'true';
      department.updatedAt = new Date();
      await this.departments.save(department);
      return {
        type: 'success' as const,
        text: value === 'true' ? 'Record activated successfully.' : 'Record deactivated successfully.',
      };
    } catch {
      return { type: 'error' as const, text: 'Something went wrong.' };
    }
  }

  private map(row: DepartmentEntity, preferredLocale = DEFAULT_LOCALE) {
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
