<?php

namespace App\Livewire\Admin\Reports;

use Livewire\Component;
use App\Models\Student;
use App\Models\ExamGrades;
use App\Models\Group;
use App\Models\AcademicYear;
use App\Models\ExamEnrollment;
use Barryvdh\DomPDF\Facade\Pdf;

class StudentsGradesReport extends Component
{
    public $groups, $academicYears = [];
    public $from_date, $to_date;
    public $selectedAcademicYearId;
    public $selectedGroupId;
    public $selectedExamId;
    public $filteredGroups = [];
    public $filteredStudents = [];
    public $filteredExams = [];
    public $student_id;
    public $gradesRecords = [];

    public function mount()
    {
        $this->academicYears = AcademicYear::where('active', 1)
            ->withTranslation()
            ->whereHas('groups')
            ->get();
    }

    public function selectAcademicYear($id)
    {
        $this->selectedAcademicYearId = $id;

        $this->selectedGroupId = null;
        $this->student_id = null;
        $this->filteredGroups = [];
        $this->filteredStudents = [];
        $this->gradesRecords = [];
        $this->groups = null;
        $this->from_date = null;
        $this->to_date = null;
        $this->filteredExams = [];
        $this->selectedExamId = [];

        $this->filteredGroups = Group::withTranslation()
            ->with(['exam_enrollment'])
            ->whereHas('exam_enrollment', function ($q) use ($id) {
                $q->where('academic_year_id', $id);
            })
            ->whereHas('student_group')
            ->get();
        $this->dispatch('updateSelect2Options', $this->filteredStudents);
    }

    public function selectGroup($groupId)
    {
        $this->selectedGroupId = $groupId;

        $this->groups = Group::with(['study_class', 'classroom', 'academic_year'])
            ->find($groupId);

        $this->filteredStudents = Student::whereHas('student_group', function ($query) use ($groupId) {
            $query->where('group_id', $groupId);
            $query->where('academic_year_id', $this->selectedAcademicYearId);
        })->get();

        $this->filteredExams = ExamEnrollment::where('group_id', $groupId)->where('academic_year_id', $this->selectedAcademicYearId)->get();

        $this->dispatch('updateSelect2Options', $this->filteredStudents);
        $this->fetchGrades();
    }

    public function selectExam($examId)
    {
        $this->selectedExamId = $examId;
        $this->fetchGrades();
    }

    public function fetchGrades()
    {
        if ($this->from_date && $this->to_date && $this->to_date < $this->from_date) {
            toastr()->error(__('The "To Date" must be a day after the "From Date".'));
            return $this->gradesRecords = [];
        }

        if ($this->selectedGroupId) {
            $query = ExamGrades::with([
                    'exam_enrollment.group',
                    'exam_enrollment.subject.grades.translations',
                    'exam_enrollment.teacher',
                    'exam_enrollment.subject',
                    'exam_enrollment.grades.grade_settings'
                ])
                ->whereHas('exam_enrollment', function ($query) {
                    $query->where('group_id', $this->selectedGroupId);
                    $query->where('academic_year_id', $this->selectedAcademicYearId);
                })
                ->where('academic_year_id', $this->selectedAcademicYearId);

            if ($this->student_id) {
                $query->where('student_id', $this->student_id);
            }

            if ($this->selectedExamId) {
                $query->whereHas('exam_enrollment', function ($query) {
                    $query->where('id', $this->selectedExamId);
                });
            }

            if ($this->from_date) {
                $query->whereHas('exam_enrollment', function ($query) {
                    $query->where('test_date', '>=', $this->from_date);
                });
            }

            if ($this->to_date) {
                $query->whereHas('exam_enrollment', function ($query) {
                    $query->where('test_date', '<=', $this->to_date);
                });
            }

            $this->gradesRecords = $query->get()->map(function ($examGrade) {
                $subject = $examGrade->exam_enrollment->subject;
                $grading = $subject->calcGrade($examGrade->grade);
                $gradeName = null;
                $gradeColor = null;

                if ($examGrade->exam_enrollment->grades) {
                    foreach ($examGrade->exam_enrollment->grades as $grade) {
                        if ($examGrade->grade >= $grade->min_value && $examGrade->grade <= $grade->max_value) {
                            $gradeName = $grade->grade_settings->translations->first()?->name;
                            $gradeColor = $grade->grade_settings->color;
                            break;
                        }
                    }
                }

                return (object)[
                    'exam_grade' => $examGrade,
                    'grade_color' => $gradeColor ?? $grading['color'] ?? null,
                    'grade_name' => $gradeName ?? $grading['name'] ?? null,
                    'student' => $examGrade->student,
                    'exam_date' => $examGrade->exam_enrollment->test_date ?? null,
                ];
            });
        } else {
            $this->gradesRecords = [];
        }
    }

    public function updatedFromDate()
    {
        $this->fetchGrades();
    }

    public function updatedToDate()
    {
        $this->fetchGrades();
    }

    /*public function downloadPdf()
    {
        if (!$this->gradesRecords || empty($this->gradesRecords)) {
            toastr()->error(__('No grades available to export.'));
            return;
        }

        $data = [
            'gradesRecords' => $this->gradesRecords,
        ];

        $fontPath = public_path('assets/admin/fonts/arial-font/Amiri-Regular.ttf');
        $pdf = Pdf::loadView('admin.pdf.student-grades-report', $data)
            ->setOptions([
                'isHtml5ParserEnabled' => true,
                'isPhpEnabled' => true,
                'fontDir' => public_path('assets/admin/fonts/arial-font'),
                'fontCache' => storage_path('app/pdf-fonts'),
            ])
            ->setOption('defaultFont', 'Amiri-Regular');

        return response()->streamDownload(function () use ($pdf) {
            echo $pdf->output();
        }, 'students-grades-report.pdf');
    }*/

    public function render()
    {
        $this->dispatch('updatePrintData', $this->gradesRecords);
        return view('admin.livewire.reports.students-grades-report');
    }
}
