<?php

namespace App\Exports;

use Maatwebsite\Excel\Concerns\FromCollection;
use Maatwebsite\Excel\Concerns\WithHeadings;

class StudentsGradesExport implements FromCollection, WithHeadings
{
    protected $students;
    protected $testId;
    protected $examName;

    public function __construct($students, $testId, $examName)
    {
        $this->students = $students;
        $this->testId = $testId;
        $this->examName = $examName;
    }

    public function collection()
    {
        return $this->students->map(function ($student) {
            return [
                'test_id' => $this->testId,
                'exam_name' => $this->examName,
                'student_code' => $student->code,
                'name' => $student->name,
                'attend' => 1,
                'grade' => '',
            ];
        });
    }

    public function headings(): array
    {
        return [
            'test_id',
            'exam_name',
            'student_code',
            'student_name',
            'attend',
            'grade',
        ];
    }
}