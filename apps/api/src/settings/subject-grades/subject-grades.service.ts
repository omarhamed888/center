import {
  BadRequestException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { SubjectEntity } from '../subjects/entities/subject.entity';
import { SubjectGradeBandDto } from './dto/subject-grade.dto';
import { SubjectGradeEntity } from './entities/subject-grade.entity';
import { SubjectGradeTranslationEntity } from './entities/subject-grade-translation.entity';
import { resolveCrudListPage, type CrudListPageInput } from '../../common/pagination/crud-list-pagination';

const DEFAULT_LOCALE = 'ar';

@Injectable()
export class SubjectGradesService {
  constructor(
    private readonly source: DataSource,
    @InjectRepository(SubjectGradeEntity) private readonly grades: Repository<SubjectGradeEntity>,
    @InjectRepository(SubjectGradeTranslationEntity)
    private readonly translations: Repository<SubjectGradeTranslationEntity>,
    @InjectRepository(SubjectEntity) private readonly subjects: Repository<SubjectEntity>,
  ) {}

  async list(query: CrudListPageInput = {}) {
    try {
      const page = resolveCrudListPage(query);
      // Mirror Laravel DBGradeRepository::getAll — subjects that have grade bands
      const subjects = await this.subjects.createQueryBuilder('subject')
        .leftJoinAndSelect('subject.translations', 'translation')
        .where((qb) => {
          const sub = qb.subQuery()
            .select('1')
            .from(SubjectGradeEntity, 'grade')
            .where('grade.subject_id = subject.id')
            .getQuery();
          return `EXISTS ${sub}`;
        })
        .orderBy('subject.id', 'DESC')
        .skip(page.skip)
        .take(page.take)
        .getMany();
      if (!subjects.length) return [];
      const subjectIds = subjects.map((row) => row.id);
      const bands = await this.grades.createQueryBuilder('grade')
        .leftJoinAndSelect('grade.translations', 'translation')
        .where('grade.subject_id IN (:...subjectIds)', { subjectIds })
        .orderBy('grade.id', 'DESC')
        .getMany();
      const bandsBySubject = new Map<string, SubjectGradeEntity[]>();
      for (const band of bands) {
        const list = bandsBySubject.get(band.subjectId) ?? [];
        list.push(band);
        bandsBySubject.set(band.subjectId, list);
      }
      return subjects.map((subject) => this.mapSubject(subject, bandsBySubject.get(subject.id) ?? []));
    } catch {
      throw new ServiceUnavailableException('Subject grades service unavailable.');
    }
  }

  async create(
    subjectId: string,
    finalGrade: number,
    gradingType: 'percentage' | 'absolute',
    bands: SubjectGradeBandDto[],
  ) {
    this.assertDistinctBands(bands);
    try {
      const subject = await this.subjects.findOne({
        where: { id: subjectId },
        relations: { translations: true },
      });
      if (!subject) throw new BadRequestException('subject_id is invalid.');
      return await this.source.transaction(async (manager) => {
        subject.finalGrade = finalGrade;
        subject.gradingType = gradingType;
        subject.updatedAt = new Date();
        await manager.save(SubjectEntity, subject);
        const savedBands: SubjectGradeEntity[] = [];
        for (const band of bands) {
          const grade = await manager.save(SubjectGradeEntity, {
            subjectId,
            color: band.color.trim(),
            minValue: band.min_value,
            maxValue: band.max_value,
            createdAt: new Date(),
            updatedAt: new Date(),
          });
          await manager.save(SubjectGradeTranslationEntity, {
            gradeId: grade.id,
            locale: DEFAULT_LOCALE,
            name: band.name.trim(),
            createdAt: new Date(),
            updatedAt: new Date(),
          });
          const loaded = await manager.findOne(SubjectGradeEntity, {
            where: { id: grade.id },
            relations: { translations: true },
          });
          if (!loaded) throw new ServiceUnavailableException('Subject grades service unavailable.');
          savedBands.push(loaded);
        }
        const loadedSubject = await manager.findOne(SubjectEntity, {
          where: { id: subjectId },
          relations: { translations: true },
        });
        if (!loadedSubject) throw new ServiceUnavailableException('Subject grades service unavailable.');
        return this.mapSubject(loadedSubject, savedBands);
      });
    } catch (error) {
      if (error instanceof BadRequestException || error instanceof NotFoundException) throw error;
      throw new ServiceUnavailableException('Subject grades service unavailable.');
    }
  }

  async update(
    id: string,
    subjectId: string,
    finalGrade: number,
    gradingType: 'percentage' | 'absolute',
    bands: SubjectGradeBandDto[],
  ) {
    this.assertDistinctBands(bands);
    try {
      // Mirror Laravel DBGradeRepository::update — delete by route id, then recreate from body
      const existing = await this.findSubjectWithGrades(id);
      if (!existing) throw new NotFoundException('Not found.');
      await this.grades.delete({ subjectId: id });
      return await this.create(subjectId, finalGrade, gradingType, bands);
    } catch (error) {
      if (
        error instanceof NotFoundException
        || error instanceof BadRequestException
        || error instanceof ServiceUnavailableException
      ) throw error;
      throw new ServiceUnavailableException('Subject grades service unavailable.');
    }
  }

  async remove(id: string) {
    try {
      const existing = await this.findSubjectWithGrades(id);
      if (!existing) throw new NotFoundException('Not found.');
      // Mirror Laravel DBGradeRepository::delete — hard-delete grade bands (no SoftDeletes on grades)
      await this.grades.delete({ subjectId: id });
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      throw new ServiceUnavailableException('Subject grades service unavailable.');
    }
  }

  private async findSubjectWithGrades(subjectId: string) {
    const subject = await this.subjects.findOne({
      where: { id: subjectId },
      relations: { translations: true },
    });
    if (!subject) return null;
    const count = await this.grades.count({ where: { subjectId } });
    if (!count) return null;
    return subject;
  }

  private assertDistinctBands(bands: SubjectGradeBandDto[]) {
    const names = bands.map((band) => band.name.trim());
    const mins = bands.map((band) => band.min_value);
    const maxes = bands.map((band) => band.max_value);
    if (names.some((name) => !name)) throw new BadRequestException('Band name is required.');
    if (new Set(names).size !== names.length) throw new BadRequestException('Band names must be distinct.');
    if (new Set(mins).size !== mins.length) throw new BadRequestException('min_value values must be distinct.');
    if (new Set(maxes).size !== maxes.length) throw new BadRequestException('max_value values must be distinct.');
  }

  private mapSubject(subject: SubjectEntity, bands: SubjectGradeEntity[], preferredLocale = DEFAULT_LOCALE) {
    const translation = subject.translations?.find((item) => item.locale === preferredLocale)
      ?? subject.translations?.[0];
    return {
      id: String(subject.id),
      subject_id: String(subject.id),
      name: translation?.name ?? '',
      final_grade: Number(subject.finalGrade),
      grading_type: subject.gradingType,
      locale: translation?.locale ?? preferredLocale,
      bands: bands.map((band) => this.mapBand(band, preferredLocale)),
    };
  }

  private mapBand(band: SubjectGradeEntity, preferredLocale = DEFAULT_LOCALE) {
    const translation = band.translations?.find((item) => item.locale === preferredLocale)
      ?? band.translations?.[0];
    return {
      id: String(band.id),
      name: translation?.name ?? '',
      color: band.color,
      min_value: Number(band.minValue),
      max_value: Number(band.maxValue),
      locale: translation?.locale ?? preferredLocale,
    };
  }
}
