<?php

namespace Database\Seeders;

use App\Models\AcademicYear;
use App\Models\Classroom;
use App\Models\DailyFollowUp;
use App\Models\DailyStudy;
use App\Models\Department;
use App\Models\ExamEnrollment;
use App\Models\ExamGrades;
use App\Models\Group;
use App\Models\GroupSchedule;
use App\Models\GroupSession;
use App\Models\GroupTeacherSubject;
use App\Models\HomeworkStatus;
use App\Models\PaymentSetting;
use App\Models\PaymentStatus;
use App\Models\Student;
use App\Models\StudentAttendance;
use App\Models\StudentBehavior;
use App\Models\StudentGroup;
use App\Models\StudentTransaction;
use App\Models\StudentTransactionDetail;
use App\Models\StudyClass;
use App\Models\Subject;
use App\Models\Teacher;
use App\Models\Type;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use RuntimeException;

class ReleaseCandidateDemoSeeder extends Seeder
{
    /**
     * Build a small, deterministic, relational data set for local release-candidate checks.
     *
     * This seeder never truncates tables and is deliberately unavailable outside local/test.
     */
    public function run(): void
    {
        if (! app()->environment(['local', 'testing'])) {
            throw new RuntimeException('ReleaseCandidateDemoSeeder is restricted to local/testing environments.');
        }

        DB::transaction(function (): void {
            $academicYear = $this->translatedRecord(AcademicYear::class, 'RC 2026/2027', [
                'active' => true,
                'start_date' => '2026-08-01',
                'end_date' => '2027-07-31',
            ], 'العام التجريبي ٢٠٢٦/٢٠٢٧');

            $type = $this->translatedRecord(Type::class, 'RC Student Type', [
                'active' => true,
            ], 'نوع طالب تجريبي');

            $department = $this->translatedRecord(Department::class, 'RC Science Department', [
                'active' => true,
            ], 'القسم العلمي التجريبي');

            $studyClass = $this->translatedRecord(StudyClass::class, 'RC Grade 10', [
                'active' => true,
            ], 'الصف الأول الثانوي التجريبي');

            $classroom = $this->translatedRecord(Classroom::class, 'RC Hall A', [
                'active' => true,
            ], 'القاعة التجريبية أ');

            $subject = $this->translatedRecord(Subject::class, 'RC Mathematics', [
                'active' => true,
                'department_id' => $department->getKey(),
                'final_grade' => 100,
                'grading_type' => 'absolute',
            ], 'رياضيات تجريبية');

            $paymentStatus = $this->paymentStatus();
            PaymentSetting::query()->firstOrCreate(['name' => 'monthly']);
            $homeworkStatus = $this->translatedRecord(HomeworkStatus::class, 'RC Homework Complete', [
                'active' => true,
                'color' => '#198754',
            ], 'الواجب مكتمل تجريبي');
            $studentBehavior = $this->translatedRecord(StudentBehavior::class, 'RC Positive Behavior', [
                'active' => true,
                'color' => '#0D6EFD',
            ], 'سلوك إيجابي تجريبي');
            $dailyStudy = $this->translatedRecord(DailyStudy::class, 'RC Daily Study Complete', [
                'active' => true,
                'color' => '#6F42C1',
            ], 'المذاكرة اليومية مكتملة تجريبي');

            $teacher = $this->teacher();
            $students = $this->students($type, $paymentStatus);

            $group = $this->translatedRecord(Group::class, 'RC Group Alpha', [
                'active' => true,
                'academic_year_id' => $academicYear->getKey(),
                'study_class_id' => $studyClass->getKey(),
                'classroom_id' => $classroom->getKey(),
                'payment_student' => 500,
                'student_number' => 20,
                'session_number' => 8,
            ], 'المجموعة التجريبية ألف');

            GroupTeacherSubject::query()->updateOrCreate([
                'group_id' => $group->getKey(),
                'subject_id' => $subject->getKey(),
                'teacher_id' => $teacher->getKey(),
                'academic_year_id' => $academicYear->getKey(),
            ]);

            GroupSchedule::query()->updateOrCreate([
                'group_id' => $group->getKey(),
                'subject_id' => $subject->getKey(),
                'day_of_week' => 2,
            ], [
                'start_time' => '17:00:00',
                'end_time' => '19:00:00',
            ]);

            foreach ($students as $student) {
                StudentGroup::withoutGlobalScopes()->updateOrCreate([
                    'student_id' => $student->getKey(),
                    'academic_year_id' => $academicYear->getKey(),
                ], [
                    'group_id' => $group->getKey(),
                ]);
            }

            $session = GroupSession::withoutGlobalScopes()->updateOrCreate([
                'group_id' => $group->getKey(),
                'teacher_id' => $teacher->getKey(),
                'subject_id' => $subject->getKey(),
                'academic_year_id' => $academicYear->getKey(),
                'session_date' => '2026-08-04 17:00:00',
            ]);

            foreach ($students as $student) {
                StudentAttendance::withoutGlobalScopes()->updateOrCreate([
                    'group_session_id' => $session->getKey(),
                    'student_id' => $student->getKey(),
                ], [
                    'active' => true,
                ]);

                DailyFollowUp::withoutGlobalScopes()->updateOrCreate([
                    'group_session_id' => $session->getKey(),
                    'student_id' => $student->getKey(),
                ], [
                    'homework_status_id' => $homeworkStatus->getKey(),
                    'student_behavior_id' => $studentBehavior->getKey(),
                    'daily_study_id' => $dailyStudy->getKey(),
                    'academic_year_id' => $academicYear->getKey(),
                    'note' => 'RC linked daily follow-up record.',
                ]);
            }

            $exam = ExamEnrollment::withoutGlobalScopes()->updateOrCreate([
                'name' => 'RC Mathematics Quiz',
                'group_id' => $group->getKey(),
                'academic_year_id' => $academicYear->getKey(),
            ], [
                'test_date' => '2026-08-05',
                'teacher_id' => $teacher->getKey(),
                'subject_id' => $subject->getKey(),
                'final_grade' => 100,
                'grading_type' => 'absolute',
            ]);

            foreach ($students as $index => $student) {
                ExamGrades::withoutGlobalScopes()->updateOrCreate([
                    'test_id' => $exam->getKey(),
                    'student_id' => $student->getKey(),
                    'academic_year_id' => $academicYear->getKey(),
                ], [
                    'attend' => true,
                    'grade' => $index === 0 ? 87 : 74,
                ]);
            }

            $transaction = StudentTransaction::withoutGlobalScopes()->updateOrCreate([
                'billing_month' => '2026-08',
                'group_id' => $group->getKey(),
                'academic_year_id' => $academicYear->getKey(),
            ]);

            foreach ($students as $index => $student) {
                $paid = $index === 0 ? 500 : 300;
                StudentTransactionDetail::withoutGlobalScopes()->updateOrCreate([
                    'student_transaction_id' => $transaction->getKey(),
                    'student_id' => $student->getKey(),
                ], [
                    'amount' => 500,
                    'discounted' => 0,
                    'paid' => $paid,
                    'remain' => 500 - $paid,
                    'payment_status_id' => $paymentStatus->getKey(),
                    'payment_date' => '2026-08-03 12:00:00',
                ]);
            }
        });

        $this->command?->info('Release-candidate demo data is ready (teacher: rc_teacher, students: rc_student_1 / rc_student_2, password: 123456789).');
    }

    /** @param class-string<Model> $modelClass */
    private function translatedRecord(string $modelClass, string $englishName, array $attributes, string $arabicName): Model
    {
        $model = $modelClass::withoutGlobalScopes()
            ->whereHas('translations', fn ($query) => $query
                ->where('locale', 'en')
                ->where('name', $englishName))
            ->first();

        $values = array_merge($attributes, [
            'en' => ['name' => $englishName],
            'ar' => ['name' => $arabicName],
        ]);

        if ($model) {
            if (method_exists($model, 'trashed') && $model->trashed()) {
                $model->restore();
            }
            $model->update($values);

            return $model->refresh();
        }

        return $modelClass::query()->create($values);
    }

    private function paymentStatus(): PaymentStatus
    {
        $status = PaymentStatus::withoutGlobalScopes()->withTrashed()
            ->firstOrNew(['color' => '#28A745']);
        $status->fill([
            'active' => true,
            'en' => ['name' => 'RC Partially Paid'],
            'ar' => ['name' => 'مدفوع جزئياً تجريبي'],
        ]);
        $status->deleted_at = null;
        $status->save();

        return $status;
    }

    private function teacher(): Teacher
    {
        DB::table('teachers')->updateOrInsert(['user_name' => 'rc_teacher'], [
            'name' => 'RC Teacher',
            'code' => 'RC-T-001',
            'email' => 'rc.teacher@example.test',
            'phone' => '01000009001',
            'whatsapp' => '01000009001',
            'national_id' => '29901010000001',
            'address' => 'Local RC fixture',
            'notes' => 'Release-candidate test account; local only.',
            'password' => Hash::make('123456789'),
            'image' => null,
            'employment_type' => 'full_time',
            'salary' => 4500,
            'active' => true,
            'deleted_at' => null,
            'updated_at' => now(),
            'created_at' => now(),
        ]);

        $teacher = Teacher::withoutGlobalScopes()->where('user_name', 'rc_teacher')->firstOrFail();
        $teacher->syncRoles(['Teacher']);

        return $teacher;
    }

    /** @return array<int, Student> */
    private function students(Type $type, PaymentStatus $paymentStatus): array
    {
        $students = [];

        foreach ([
            ['index' => 1, 'name' => 'RC Student One'],
            ['index' => 2, 'name' => 'RC Student Two'],
        ] as $fixture) {
            $index = $fixture['index'];
            DB::table('students')->updateOrInsert(['user_name' => "rc_student_{$index}"], [
                'name' => $fixture['name'],
                'code' => sprintf('RC-S-%03d', $index),
                'type_id' => $type->getKey(),
                'email' => "rc.student.{$index}@example.test",
                'phone' => sprintf('010000091%02d', $index),
                'whatsapp' => sprintf('010000091%02d', $index),
                'national_id' => sprintf('306010100000%02d', $index),
                'address' => 'Local RC fixture',
                'notes' => 'Release-candidate test account; local only.',
                'password' => Hash::make('123456789'),
                'payment_status_id' => $paymentStatus->getKey(),
                'image' => null,
                'active' => true,
                'deleted_at' => null,
                'updated_at' => now(),
                'created_at' => now(),
            ]);

            $student = Student::withoutGlobalScopes()->where('user_name', "rc_student_{$index}")->firstOrFail();
            $student->syncRoles(['Student']);
            $students[] = $student;
        }

        return $students;
    }
}
