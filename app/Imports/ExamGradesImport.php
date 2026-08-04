<?php

namespace App\Imports;

use Maatwebsite\Excel\Concerns\ToCollection;
use Maatwebsite\Excel\Concerns\WithHeadingRow;
use Maatwebsite\Excel\Concerns\WithValidation;
use Illuminate\Support\Collection;
use App\Models\Student;
use App\Models\ExamGrades;
use App\Models\ExamEnrollment;
use App\Models\Subject;

class ExamGradesImport implements ToCollection, WithHeadingRow, WithValidation
{
    private $errors = [];

    public function collection(Collection $rows)
    {
        foreach ($rows as $index => $row) { 
            $studentCode = $row['student_code'];
            $grade = $row['grade'];
            $attend = $row['attend'];
            $testId = $row['test_id'];

            $student = Student::where('code', $studentCode)->first();
            $examEnrollment = ExamEnrollment::find($testId);
            $subject = Subject::find($examEnrollment->subject_id);

            if ($grade > $examEnrollment->final_grade) {
                $this->errors[] = [
                    'row' => $index + 2,
                    'error' => __('Grade exceeds the maximum allowed grade for this subject.'),
                ];
                continue;
            }

            if ($attend == 0) {
                $grade = null;
            }

            ExamGrades::updateOrCreate(
                [
                    'test_id' => $testId,
                    'student_id' => $student->id,
                ],
                [
                    'grade' => $grade,
                    'attend' => $attend,
                    'academic_year_id' => $examEnrollment->academic_year_id,
                ]
            );
        }
    }

    public function rules(): array
    {
        return [
            '*.student_code' => 'required|exists:students,code',
            '*.grade' => 'nullable|numeric|min:0',
            '*.test_id' => 'required|exists:exam_enrollments,id',
            '*.attend' => 'required|boolean',
        ];
    }

    public function getErrors()
    {
        return $this->errors;
    }
}
