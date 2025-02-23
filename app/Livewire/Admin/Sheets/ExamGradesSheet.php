<?php

namespace App\Livewire\Admin\Sheets;

use Livewire\Component;
use App\Models\Student;
use App\Models\Group;
use App\Models\GroupSession;
use App\Models\AcademicYear;
use App\Models\StudyClass;
use App\Models\ExamEnrollment;
use Carbon\Carbon;

class ExamGradesSheet extends Component
{
    public $academicYears = [];
    public $selectedAcademicYearId;
    public $selectedGroupId;
    public $filteredGroups = [];
    public $filteredStudents = [];
    public $months = [];
    public $studyClassName;
    public $groupName;
    public $selectedMonth;
    public $examNames = [];
    public $selectedMonthName;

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
        $this->filteredGroups = [];
        $this->filteredStudents = [];
        $this->months = [];
        $this->studyClassName = null;
        $this->groupName = null;


        $this->filteredGroups = Group::withTranslation()
            ->with(['group_sessions'])
            ->whereHas('group_sessions', function ($q) use ($id) {
                $q->where('academic_year_id', $id);
            })
            ->whereHas('student_group')->get();

        $academicYear = AcademicYear::find($id);
        if ($academicYear) {
            $startDate = Carbon::parse($academicYear->start_date);
            $endDate = Carbon::parse($academicYear->end_date);

            while ($startDate->lte($endDate)) {
                $this->months[] = $startDate->format('m');
                $startDate->addMonth();
            }
        }
    }

    public function selectGroup($id)
    {
        $this->selectedGroupId = $id;

        $this->selectedMonth = null;
        $this->examNames = [];
        $this->selectedMonthName = null;

        $group = Group::find($id);
        if ($group) {
            $this->groupName = $group->name;
            $this->studyClassName = $group->study_class->name;
        }

        $this->groupSessions = GroupSession::where([
                'group_id' => $id,
                'academic_year_id' => $this->selectedAcademicYearId
            ])->get();

        $this->filteredStudents = collect(Student::whereHas('student_group', function ($query) use ($id) {
            $query->where('group_id', $id);
            $query->where('academic_year_id', $this->selectedAcademicYearId);
        })
        ->orderBy('name', 'asc')
        ->get());
    }

    public function selectMonth($month)
    {
        if ($this->selectedGroupId && $month) {
            $this->examNames = ExamEnrollment::where('group_id', $this->selectedGroupId)
                ->whereMonth('test_date', $month)
                ->pluck('name')
                ->toArray();

            $this->selectedMonthName = Carbon::createFromFormat('m', $month)->format('F');
        } else {
            $this->examNames = [];
            $this->selectedMonthName = null;
        }
    }

    public function render()
    {
        $students = collect($this->filteredStudents)->map(function ($student) {
            return [
                'id' => $student->id,
                'name' => $student->name,
                'exams' => $this->examNames,
                'group' => $this->groupName,
                'study_class' => $this->studyClassName,
                'month' => $this->selectedMonthName,
            ];
        });

        $this->dispatch('updatePrintData', $students->toArray());
        return view('admin.livewire.sheets.exam-grades-sheet');
    }
}