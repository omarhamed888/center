import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CreateStudentDto } from '../students/dto/student.dto';
import { CreateTeacherDto } from '../teachers/dto/teacher.dto';

describe('people DTO validation', () => {
  it('normalizes common Egyptian mobile formats for teachers', async () => {
    const dto = plainToInstance(CreateTeacherDto, {
      name: 'Teacher',
      user_name: 'teacher_1',
      phone: '+20 10 1234 5678',
      whatsapp: '1012345678',
      role: 'Teacher role',
      employment_type: 'full_time',
    });

    expect(await validate(dto)).toHaveLength(0);
    expect(dto.phone).toBe('01012345678');
    expect(dto.whatsapp).toBe('01012345678');
  });

  it('accepts the paid status for students and rejects teacher-only bonus status', async () => {
    const valid = plainToInstance(CreateStudentDto, {
      name: 'Student',
      phone: '01012345678',
      whatsapp: '+20 10 1234 5678',
      type_id: '1',
      role: 'Student role',
      group_ids: ['7'],
      payment_status_id: '4',
    });

    expect(await validate(valid)).toHaveLength(0);
    expect(valid.whatsapp).toBe('01012345678');

    const invalid = plainToInstance(CreateStudentDto, {
      ...valid,
      payment_status_id: '5',
    });
    const errors = await validate(invalid);
    expect(errors.some((error) => error.property === 'payment_status_id')).toBe(true);
  });
});
