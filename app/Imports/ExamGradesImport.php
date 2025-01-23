<?php

namespace App\Imports;

use Maatwebsite\Excel\Concerns\ToCollection;
use Maatwebsite\Excel\Concerns\WithHeadingRow;
use Maatwebsite\Excel\Concerns\WithValidation;
use Illuminate\Support\Collection;
use App\Models\Student;
use App\Models\ExamGrades;

class ExamGradesImport implements ToCollection, WithHeadingRow, WithValidation
{
    protected $testId;

    public function __construct($testId)
    {
        $this->testId = $testId;
    }

    public function collection(Collection $rows)
    {
        foreach ($rows as $row) {
            $studentCode = $row['student_code'];
            $grade = $row['grade'];

            $student = Student::where('code', $studentCode)->first();

            if (!$student) {
                continue;
            }

            ExamGrades::updateOrCreate(
                [
                    'test_id' => $this->testId,
                    'student_id' => $student->id,
                ],
                [
                    'grade' => $grade,
                ]
            );
        }
    }

    public function rules(): array
    {
        return [
            '*.student_code' => 'required|exists:students,code',
            '*.grade' => 'required|numeric|min:0',
        ];
    }
}