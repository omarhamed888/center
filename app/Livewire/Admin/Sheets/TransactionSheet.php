<?php

namespace App\Livewire\Admin\Sheets;

use Livewire\Component;
use App\Models\Student;
use App\Models\Group;
use App\Models\AcademicYear;
use App\Models\StudyClass;
use Carbon\Carbon;

class TransactionSheet extends Component
{
    public $groups, $academicYears = [];
    public $from_date, $to_date;
    public $selectedAcademicYearId;
    public $selectedGroupId = [];
    public $filteredGroups = [];
    public $filteredStudents = [];
    public $student_id = [];
    public $attendanceRecords = [];
    public $months = [];
    public $studyClassName;
    public $groupName;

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
        $this->student_id = null;
        $this->filteredGroups = [];
        $this->filteredStudents = [];
        $this->attendanceRecords = [];
        $this->groups = null;
        $this->from_date = null;
        $this->to_date = null;
        $this->months = [];
        $this->studyClassName = null;
        $this->groupName = null;

        $this->filteredGroups = Group::withTranslation()
            ->whereHas('student_group', function ($query) use ($id) {
                $query->where('academic_year_id', $id);
            })
            ->get();

        $this->dispatch('updateSelect2Options', $this->filteredGroups);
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

    public function selectGroup($groupIds)
    {
        $this->selectedGroupId = $groupIds;
        $this->filteredStudents = [];

        if (empty($groupIds)) {
            $groupIds = $this->filteredGroups->pluck('id')->toArray();
        }

        foreach ($groupIds as $groupId) {
            if ($groupId === 'all') {
                $students = Student::whereHas('student_group', function ($query) {
                    $query->where('academic_year_id', $this->selectedAcademicYearId);
                })
                ->orderBy('name', 'asc')
                ->get();

                if ($students->isNotEmpty()) {
                    $this->filteredStudents['all'] = $students;
                }
                break;
            } else {
                $group = Group::find($groupId);

                $students = Student::whereHas('student_group', function ($query) use ($groupId) {
                    $query->where('group_id', $groupId);
                    $query->where('academic_year_id', $this->selectedAcademicYearId);
                })
                ->orderBy('name', 'asc')
                ->get();

                if ($students->isNotEmpty()) {
                    $this->filteredStudents[$groupId] = $students;
                }
            }
        }
    }

    public function render()
    {
        $students = [];
        foreach ($this->filteredStudents as $groupId => $groupStudents) {
            $group = $this->filteredGroups->firstWhere('id', $groupId);
            $studyClassName = $group->study_class->name;

            foreach ($groupStudents as $student) {
                $students[] = [
                    'id' => $student->id,
                    'name' => $student->name,
                    'months' => $this->months,
                    'group' => $group->name,
                    'study_class' => $studyClassName,
                ];
            }
        }

        $this->dispatch('updatePrintData', $students);
        return view('admin.livewire.sheets.transaction-sheet');
    }
}