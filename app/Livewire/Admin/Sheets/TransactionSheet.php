<?php

namespace App\Livewire\Admin\Sheets;

use Livewire\Component;
use App\Models\Student;
use App\Models\Group;
use App\Models\GroupSession;
use App\Models\AcademicYear;
use App\Models\StudyClass;
use Carbon\Carbon;

class TransactionSheet extends Component
{
    public $groups, $academicYears = [];
    public $from_date, $to_date;
    public $selectedAcademicYearId;
    public $selectedGroupId = [];
    public $selectedSessionId;
    public $filteredGroups = [];
    public $filteredStudents = [];
    public $student_id = [];
    public $attendanceRecords = [];
    public $groupSessions = [];
    public $months = [];
    public $studyClassName;
    public $groupName;
    public $loading = false;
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
        $this->groupSessions = [];
        $this->months = [];
        $this->studyClassName = null;
        $this->groupName = null;

        $this->loading = true;

        $this->filteredGroups = Group::withTranslation()
            ->with(['group_sessions', 'study_class'])
            ->whereHas('group_sessions', function ($q) use ($id) {
                $q->where('academic_year_id', $id);
            })
            ->whereHas('student_group')->get();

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

        $this->loading = false;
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
                $this->filteredStudents = collect(Student::whereHas('student_group', function ($query) {
                    $query->where('academic_year_id', $this->selectedAcademicYearId);
                })
                ->orderBy('name', 'asc')
                ->get());
                break;
            } else {
                $group = Group::find($groupId);

                $this->groupSessions[$groupId] = GroupSession::where([
                    'group_id' => $groupId,
                    'academic_year_id' => $this->selectedAcademicYearId
                ])->get();

                $this->filteredStudents[$groupId] = collect(Student::whereHas('student_group', function ($query) use ($groupId) {
                    $query->where('group_id', $groupId);
                    $query->where('academic_year_id', $this->selectedAcademicYearId);
                })
                ->orderBy('name', 'asc')
                ->get());
            }
        }
    }

    public function render()
    {
        $students = [];
        foreach ($this->filteredStudents as $groupId => $groupStudents) {
            $group = $this->filteredGroups->firstWhere('id', $groupId);
            $studyClassName = $group->study_class->name;

            $students[$groupId] = $groupStudents->map(function ($student) use ($studyClassName) {
                return [
                    'id' => $student->id,
                    'name' => $student->name,
                    'months' => $this->months,
                    'group' => $this->groupName,
                    'study_class' => $studyClassName,
                ];
            });
        }

        $this->dispatch('updatePrintData', $students);
        return view('admin.livewire.sheets.transaction-sheet');
    }
}