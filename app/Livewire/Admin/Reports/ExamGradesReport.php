<?php

namespace App\Livewire\Admin\Reports;

use Livewire\Component;
use App\Models\Student;
use App\Models\ExamGrades;
use App\Models\Group;
use App\Models\StudyClass;
use App\Models\ExamEnrollment;
use App\Models\ExamEnrollmentGrades;
use Barryvdh\DomPDF\Facade\Pdf;
use Carbon\Carbon;

class ExamGradesReport extends Component
{
    public $groups, $studyClasses = [];
    public $from_date, $to_date;
    public $selectedStudyClassId;
    public $studentsWithGrades = [];
    public $exists = false;

    public function mount()
    {
        $this->studyClasses = StudyClass::where('active', 1)
            ->withTranslation()
            ->get();
    }

    public function selectStudyClass($id)
    {
        $this->selectedStudyClassId = $id;
        $this->fetchGrades();
    }

    public function updatedFromDate()
    {
        $this->fetchGrades();
    }

    public function updatedToDate()
    {
        $this->fetchGrades();
    }

    public function fetchGrades()
    {
        if ($this->from_date && $this->to_date && $this->to_date < $this->from_date) {
            toastr()->error(__('The "To Date" must be a day after the "From Date".'));
            return $this->studentsWithGrades = [];
        }

        $this->studentsWithGrades = [];
        $this->exists = false; // Reset the flag

        if ($this->selectedStudyClassId && $this->from_date && $this->to_date) {
            $students = Student::whereHas('student_group', function ($query) {
                $query->whereHas('group', function ($q) {
                    $q->where('study_class_id', $this->selectedStudyClassId);
                });
            })->get();

            $hasExams = false; // Flag to check if any exams exist in the period

            foreach ($students as $student) {
                $grades = ExamGrades::where('student_id', $student->id)
                    ->whereHas('exam_enrollment', function ($query) {
                        $query->whereBetween('test_date', [
                            Carbon::parse($this->from_date)->startOfDay(),
                            Carbon::parse($this->to_date)->endOfDay()
                        ]);
                    })
                    ->get();

                if ($grades->isNotEmpty()) {
                    $hasExams = true; // Set the flag to true if exams exist
                }

                $totalGrade = $grades->sum('grade');

                $gradeName = '-';
                $gradeColor = '#ffffff';

                if ($grades->count() === 1) {
                    $examEnrollment = $grades->first()->exam_enrollment;

                    $gradeSetting = ExamEnrollmentGrades::where('exam_enrollments_id', $examEnrollment->id)
                        ->where('min_value', '<=', $totalGrade)
                        ->where('max_value', '>=', $totalGrade)
                        ->first();

                    if ($gradeSetting) {
                        $gradeName = $gradeSetting->grade_settings->name;
                        $gradeColor = $gradeSetting->grade_settings->color;
                    }
                }

                $this->studentsWithGrades[] = [
                    'student' => $student,
                    'total_grade' => $totalGrade,
                    'grade_name' => $gradeName,
                    'grade_color' => $gradeColor,
                ];
            }

            // If no exams were found, set the flag
            if (!$hasExams) {
                $this->exists = true;
                $this->studentsWithGrades = []; // Clear the studentsWithGrades array
            }
        }
    }

    public function render()
    {
        return view('admin.livewire.reports.exam-grades-report');
    }
}