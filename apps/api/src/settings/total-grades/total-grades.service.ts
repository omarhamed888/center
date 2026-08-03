import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, In, Repository } from 'typeorm';
import { GradeEntity } from '../grades/entities/grade.entity';
import { TotalGradeRatingDto } from './dto/total-grade.dto';
import { TotalGradeRatingEntity } from './entities/total-grade-rating.entity';
import { TotalGradeEntity } from './entities/total-grade.entity';
import { resolveCrudListPage, type CrudListPageInput } from '../../common/pagination/crud-list-pagination';

const DEFAULT_LOCALE = 'ar';

@Injectable()
export class TotalGradesService {
  constructor(
    private readonly source: DataSource,
    @InjectRepository(TotalGradeEntity) private readonly totalGrades: Repository<TotalGradeEntity>,
    @InjectRepository(TotalGradeRatingEntity)
    private readonly ratings: Repository<TotalGradeRatingEntity>,
    @InjectRepository(GradeEntity) private readonly gradeSettings: Repository<GradeEntity>,
  ) {}

  async list(query: CrudListPageInput = {}) {
    try {
      const page = resolveCrudListPage(query);
      // Mirror Laravel RecordOrderScope on total_grades.final_grade ASC
      const rows = await this.totalGrades.createQueryBuilder('totalGrade')
        .leftJoinAndSelect('totalGrade.ratings', 'rating')
        .leftJoinAndSelect('rating.gradeSettings', 'gradeSettings')
        .leftJoinAndSelect('gradeSettings.translations', 'translation')
        .orderBy('totalGrade.finalGrade', 'ASC')
        .addOrderBy('rating.id', 'DESC')
        .skip(page.skip)
        .take(page.take)
        .getMany();
      return rows.map((row) => this.map(row));
    } catch {
      throw new ServiceUnavailableException('Total grades service unavailable.');
    }
  }

  async create(
    finalGrade: number,
    gradingType: 'percentage' | 'absolute',
    ratings: TotalGradeRatingDto[],
  ) {
    this.assertDistinctRatings(ratings);
    try {
      await this.assertGradeSettingsExist(ratings);
      // Mirror Laravel TotalGradeRequest: unique:total_grades,final_grade
      const existing = await this.totalGrades.findOne({ where: { finalGrade } });
      if (existing) throw new ConflictException('final_grade already exists.');
      return await this.source.transaction(async (manager) => {
        const totalGrade = await manager.save(TotalGradeEntity, {
          finalGrade,
          gradingType,
          createdAt: new Date(),
          updatedAt: new Date(),
        });
        for (const rating of ratings) {
          await manager.save(TotalGradeRatingEntity, {
            totalGradesId: totalGrade.id,
            gradeSettingsId: rating.grade_settings_id,
            minValue: rating.min_value,
            maxValue: rating.max_value,
            createdAt: new Date(),
            updatedAt: new Date(),
          });
        }
        const loaded = await manager.findOne(TotalGradeEntity, {
          where: { id: totalGrade.id },
          relations: {
            ratings: { gradeSettings: { translations: true } },
          },
        });
        if (!loaded) throw new ServiceUnavailableException('Total grades service unavailable.');
        return this.map(loaded);
      });
    } catch (error) {
      if (
        error instanceof ConflictException
        || error instanceof BadRequestException
        || error instanceof NotFoundException
      ) throw error;
      throw new ServiceUnavailableException('Total grades service unavailable.');
    }
  }

  async update(
    id: string,
    finalGrade: number,
    gradingType: 'percentage' | 'absolute',
    ratings: TotalGradeRatingDto[],
  ) {
    this.assertDistinctRatings(ratings);
    try {
      const existing = await this.totalGrades.findOne({ where: { id } });
      if (!existing) throw new NotFoundException('Not found.');
      await this.assertGradeSettingsExist(ratings);
      // Mirror unique:total_grades,final_grade while ignoring self (usable Nest update parity)
      const clash = await this.totalGrades.createQueryBuilder('totalGrade')
        .where('totalGrade.final_grade = :finalGrade', { finalGrade })
        .andWhere('totalGrade.id <> :id', { id })
        .getOne();
      if (clash) throw new ConflictException('final_grade already exists.');
      return await this.source.transaction(async (manager) => {
        existing.finalGrade = finalGrade;
        existing.gradingType = gradingType;
        existing.updatedAt = new Date();
        await manager.save(TotalGradeEntity, existing);
        // Mirror Laravel DBTotalGradesRepository::update — replace all nested ratings
        await manager.delete(TotalGradeRatingEntity, { totalGradesId: id });
        for (const rating of ratings) {
          await manager.save(TotalGradeRatingEntity, {
            totalGradesId: id,
            gradeSettingsId: rating.grade_settings_id,
            minValue: rating.min_value,
            maxValue: rating.max_value,
            createdAt: new Date(),
            updatedAt: new Date(),
          });
        }
        const loaded = await manager.findOne(TotalGradeEntity, {
          where: { id },
          relations: {
            ratings: { gradeSettings: { translations: true } },
          },
        });
        if (!loaded) throw new NotFoundException('Not found.');
        return this.map(loaded);
      });
    } catch (error) {
      if (
        error instanceof NotFoundException
        || error instanceof ConflictException
        || error instanceof BadRequestException
        || error instanceof ServiceUnavailableException
      ) throw error;
      throw new ServiceUnavailableException('Total grades service unavailable.');
    }
  }

  async remove(id: string) {
    try {
      const existing = await this.totalGrades.findOne({ where: { id } });
      if (!existing) throw new NotFoundException('Not found.');
      // No SoftDeletes on total_grades — hard delete; ratings cascade via FK
      await this.totalGrades.delete({ id });
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      throw new ServiceUnavailableException('Total grades service unavailable.');
    }
  }

  private async assertGradeSettingsExist(ratings: TotalGradeRatingDto[]) {
    const ids = [...new Set(ratings.map((rating) => rating.grade_settings_id))];
    const found = await this.gradeSettings.find({ where: { id: In(ids) } });
    if (found.length !== ids.length) {
      throw new BadRequestException('grade_settings_id is invalid.');
    }
  }

  private assertDistinctRatings(ratings: TotalGradeRatingDto[]) {
    const mins = ratings.map((rating) => rating.min_value);
    const maxes = ratings.map((rating) => rating.max_value);
    if (new Set(mins).size !== mins.length) {
      throw new BadRequestException('min_value values must be distinct.');
    }
    if (new Set(maxes).size !== maxes.length) {
      throw new BadRequestException('max_value values must be distinct.');
    }
  }

  private map(row: TotalGradeEntity, preferredLocale = DEFAULT_LOCALE) {
    const ratings = [...(row.ratings ?? [])].sort((left, right) => Number(right.id) - Number(left.id));
    return {
      id: String(row.id),
      final_grade: Number(row.finalGrade),
      grading_type: row.gradingType,
      locale: preferredLocale,
      ratings: ratings.map((rating) => this.mapRating(rating, preferredLocale)),
    };
  }

  private mapRating(rating: TotalGradeRatingEntity, preferredLocale = DEFAULT_LOCALE) {
    const grade = rating.gradeSettings;
    const translation = grade?.translations?.find((item) => item.locale === preferredLocale)
      ?? grade?.translations?.[0];
    return {
      id: String(rating.id),
      grade_settings_id: String(rating.gradeSettingsId),
      grade_settings_name: translation?.name ?? '',
      grade_settings_color: grade?.color ?? '',
      min_value: Number(rating.minValue),
      max_value: Number(rating.maxValue),
      locale: translation?.locale ?? preferredLocale,
    };
  }
}
