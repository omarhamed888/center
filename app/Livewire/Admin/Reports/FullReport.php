<?php

namespace App\Livewire\Admin\Reports;

use Livewire\Component;
use App\Models\Student;
use App\Models\ExamGrades;
use App\Models\Group;
use App\Models\GroupSession;
use App\Models\AcademicYear;

class FullReport extends Component
{
    public $groups, $academicYears = [];
    public $from_date, $to_date;
    public $selectedAcademicYearId;
    public $selectedGroupId;
    public $selectedSessionId;
    public $filteredGroups = [];
    public $filteredStudents = [];
    public $student_id;
    public $fullRecords = [];
    public $followUpRecords = [];
    public $gradesRecords = [];

    public function mount()
    {
        $this->academicYears = AcademicYear::where('active', 1)->withTranslation()->get();
    }

    public function selectAcademicYear($id)
    {
        $this->selectedAcademicYearId = $id;

        $this->selectedGroupId = null;
        $this->student_id = null;
        $this->filteredGroups = [];
        $this->filteredStudents = [];
        $this->fullRecords = [];
        $this->gradesRecords = [];
        $this->groups = null;
        $this->from_date = null;
        $this->to_date = null;

        $this->filteredGroups = Group::withTranslation()
            ->with(['group_sessions'])
            ->whereHas('group_sessions', function ($q) use ($id) {
                $q->where('academic_year_id', $id);
            })->where('academic_year_id', $id)->get();
        $this->dispatch('updateSelect2Options', $this->filteredStudents);
    }


    public function selectGroup($id)
    {
        $this->selectedGroupId = $id;

        $this->filteredStudents = Student::whereHas('student_group', function ($query) use ($id) {
            $query->where('group_id', $id);
            $query->where('academic_year_id', $this->selectedAcademicYearId);
        })->get();

        $this->dispatch('updateSelect2Options', $this->filteredStudents);

        //$this->fetchFullRecords();
        //$this->fetchGrades();
    }

    public function fetchFullRecords()
    {
        if ($this->selectedGroupId && $this->student_id) {
            $query = GroupSession::with([
                    /*'homeworkStatus',
                    'studentBehavior',
                    'groupSession',
                    'studentAttendance',*/
                    'students' => function ($q) {
                        $q->where('student_id', $this->student_id);
                    },
                    'student_attendance' => function ($q) {
                        $q->where('student_id', $this->student_id);
                    },
                    'daily_follow_up' => function ($q) {
                        $q->where('student_id', $this->student_id);
                    }
                ])
                ->where('academic_year_id', $this->selectedAcademicYearId)
                ->where('group_id', $this->selectedGroupId);

            //if ($this->student_id) {
                /*$query->whereHas('students', function ($query) {
                    $query->where('student_id', $this->student_id);
                });*/
            //}

            $this->fullRecords = $query->get();
        } else {
            $this->fullRecords = [];
        }
    }

    public function fetchGrades()
    {
        if ($this->selectedGroupId && $this->student_id) {
            $query = ExamGrades::with(['exam_enrollment', 'exam_enrollment.group', 'exam_enrollment.subject.grades.translations'])
                ->whereHas('exam_enrollment', function ($query) {
                    $query->where('group_id', $this->selectedGroupId);
                    $query->where('academic_year_id', $this->selectedAcademicYearId);
                })
                ->where('academic_year_id', $this->selectedAcademicYearId);

            if ($this->student_id) {
                $query->where('student_id', $this->student_id);
            }

            $this->gradesRecords = $query->get()->map(function ($examGrade) {
                $subject = $examGrade->exam_enrollment->subject;
                $grading = $subject->calcGrade($examGrade->grade);

                return (object)[
                    'exam_grade' => $examGrade,
                    'grade_value' => $examGrade->grade,
                    'final_grade' => $examGrade->exam_enrollment->subject->final_grade,
                    'grade_color' => $grading?$grading['color']: null,
                    'grade_name' => $grading?$grading['name']: null,
                    'student' => $examGrade->student,
                    'exam_date' => $examGrade->exam_enrollment->test_date ?? null,
                ];
            });
        } else {
            $this->gradesRecords = [];
        }
    }

    public function render()
    {
        return view('admin.livewire.reports.full-report');
    }
}
