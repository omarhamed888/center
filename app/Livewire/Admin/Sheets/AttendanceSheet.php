<?php

namespace App\Livewire\Admin\Sheets;

use Livewire\Component;
use App\Models\Student;
use App\Models\Group;
use App\Models\AcademicYear;
use App\Models\ExamEnrollment;
use Carbon\Carbon;

class AttendanceSheet extends Component
{
    public $academicYears = [];
    public $selectedAcademicYearId;
    public $selectedGroupId = [];
    public $filteredGroups = [];
    public $filteredStudents = [];
    public $months = [];
    public $studyClassName;
    public $groupName;
    public $selectedMonth;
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

        $this->selectedGroupId = [];
        $this->filteredGroups = [];
        $this->filteredStudents = [];
        $this->studyClassName = null;
        $this->groupName = null;
        $this->selectedMonth = null;
        $this->selectedMonthName = null;

        $this->filteredGroups = Group::withTranslation()
            ->whereHas('student_group', function ($query) use ($id) {
                $query->where('academic_year_id', $id);
            })
            ->get();

        $this->calculateMonths($id);
        $this->dispatch('updateSelect2Options', $this->filteredGroups);
    }

    public function calculateMonths($academicYearId)
    {
        $academicYear = AcademicYear::find($academicYearId);
        if ($academicYear) {
            $startDate = Carbon::parse($academicYear->start_date);
            $endDate = Carbon::parse($academicYear->end_date);

            $this->months = [];
            while ($startDate->lte($endDate)) {
                $this->months[] = $startDate->format('m');
                $startDate->addMonth();
            }
        }
    }

    public function selectMonth($month)
    {
        $this->selectedMonth = $month;
        $this->selectedMonthName = Carbon::createFromFormat('m', $month)->format('F');

        $this->filteredStudents = [];

        foreach ($this->filteredGroups as $group) {
            $students = Student::whereHas('student_group', function ($query) use ($group) {
                $query->where('group_id', $group->id);
                $query->where('academic_year_id', $this->selectedAcademicYearId);
            })
            ->orderBy('name', 'asc')
            ->get();

            $this->filteredStudents[$group->id] = $students;
        }
    }

    public function selectGroup($groupIds)
    {
        $this->selectedGroupId = $groupIds;

        $this->filteredStudents = [];

        if (empty($groupIds)) {
            $this->filteredGroups = Group::withTranslation()
                ->whereHas('student_group', function ($query) {
                    $query->where('academic_year_id', $this->selectedAcademicYearId);
                })
                ->get();
        } else {
            $this->filteredGroups = Group::withTranslation()
                ->whereHas('student_group', function ($query) {
                    $query->where('academic_year_id', $this->selectedAcademicYearId);
                })
                ->whereIn('id', $groupIds)
                ->get();
        }

        foreach ($this->filteredGroups as $group) {
            $students = Student::whereHas('student_group', function ($query) use ($group) {
                $query->where('group_id', $group->id);
                $query->where('academic_year_id', $this->selectedAcademicYearId);
            })
            ->orderBy('name', 'asc')
            ->get();

            if ($students->isNotEmpty()) {
                $this->filteredStudents[$group->id] = $students;
            }
        }
    }

    public function render()
    {
        $students = [];
        foreach ($this->filteredStudents as $groupId => $groupStudents) {
            $group = $this->filteredGroups->firstWhere('id', $groupId);
            $studyClassName = $group->study_class->name;
            $groupName = $group->name;

            foreach ($groupStudents as $student) {
                $students[] = [
                    'id' => $student->id,
                    'name' => $student->name,
                    'group' => $groupName,
                    'study_class' => $studyClassName,
                    'month' => $this->selectedMonthName,
                ];
            }
        }

        $this->dispatch('updatePrintData', $students);
        return view('admin.livewire.sheets.attendance-sheet');
    }
}