<?php

namespace App\Livewire\Admin\Sheets;

use Livewire\Component;
use App\Models\Student;
use App\Models\Group;
use App\Models\GroupSession;
use App\Models\AcademicYear;
use App\Models\StudyClass;
use Carbon\Carbon;

class StudentSheet extends Component
{
    public $groups, $academicYears = [];
    public $from_date, $to_date;
    public $selectedAcademicYearId;
    public $selectedGroupId;
    public $selectedSessionId;
    public $filteredGroups = [];
    public $filteredStudents = [];
    public $student_id = [];
    public $attendanceRecords = [];
    public $groupSessions = [];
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

        $this->selectedGroupId = null;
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
        ->get(['id', 'name', 'phone', 'notes']));
    }

    public function render()
    {
        $students = collect($this->filteredStudents)->map(function ($student) {
            return [
                'id' => $student->id,
                'name' => $student->name,
                'phone' => $student->phone,
                'group' => $this->groupName,
                'study_class' => $this->studyClassName,
            ];
        });

        $this->dispatch('updatePrintData', $students->toArray());
        return view('admin.livewire.sheets.student-sheet');
    }
}