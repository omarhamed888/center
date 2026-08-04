<?php

namespace App\Exports;

use Maatwebsite\Excel\Concerns\FromCollection;
use Maatwebsite\Excel\Concerns\WithColumnWidths;
use Maatwebsite\Excel\Concerns\WithHeadings;
use Maatwebsite\Excel\Concerns\WithStyles;
use PhpOffice\PhpSpreadsheet\Worksheet\Worksheet;

class StudentsGradesExport implements FromCollection, WithHeadings, WithColumnWidths, WithStyles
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

    public function columnWidths(): array
    {
        return [
            'A' => 12,
            'B' => 30,
            'C' => 18,
            'D' => 30,
            'E' => 12,
            'F' => 14,
        ];
    }

    public function styles(Worksheet $sheet): array
    {
        $lastRow = $this->students->count() + 1;
        $sheet->freezePane('A2');
        $sheet->setAutoFilter("A1:F{$lastRow}");
        $sheet->getStyle("A1:F{$lastRow}")->getAlignment()->setVertical('center');
        $sheet->getStyle("A2:A{$lastRow}")->getNumberFormat()->setFormatCode('0');
        $sheet->getStyle("E2:E{$lastRow}")->getNumberFormat()->setFormatCode('0');
        $sheet->getStyle("F2:F{$lastRow}")->getNumberFormat()->setFormatCode('0.00');

        return [
            1 => [
                'font' => [
                    'bold' => true,
                    'color' => ['rgb' => 'FFFFFF'],
                ],
                'fill' => [
                    'fillType' => 'solid',
                    'startColor' => ['rgb' => '1F4E78'],
                ],
            ],
        ];
    }
}
