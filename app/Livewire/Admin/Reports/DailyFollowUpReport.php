<?php

namespace App\Livewire\Admin\Reports;

use Livewire\Component;
use App\Models\Student;
use App\Models\Group;
use App\Models\AcademicYear;
use App\Models\DailyFollowUp;

class DailyFollowUpReport extends Component
{
    public $search = '';
    public $studentSelected = false;
    public $selectedStudent = null;
    public $studyClasses, $groups, $dailyFollowUps, $academicYears = [];
    public $from_date, $to_date;
    public $selectedAcademicYearId;
    public $selectedGroupId;
    public $filteredGroups = [];
    public $students = [];
    public $filteredStudents = [];
    public $student_id;
    public $group;
    public $dailyFollowUpRecords = [];

    public function mount()
    {
        $this->academicYears = AcademicYear::where('active', 1)->withTranslation()->get();
    }

    public function selectAcademicYear($id)
    {
        $this->selectedAcademicYearId = $id;

        $this->filteredGroups = Group::withTranslation()->where('academic_year_id', $id)->get();
    }

    public function selectGroup($id)
    {
        $this->selectedGroupId = $id;

        $this->groups = Group::with(['teacher', 'subject', 'study_class', 'classroom', 'academic_year'])
        ->where('academic_year_id', $this->selectedAcademicYearId)
        ->find($id);

        $this->filteredStudents = Student::whereHas('student_group', function ($query) use ($id) {
            $query->where('group_id', $id);
        })->get();

        $this->dispatch('updateSelect2Options', $this->filteredStudents);
    }

    public function selectStudent($id)
    {
        $this->student_id = $id;
        $this->selectedStudent = Student::find($id);

        if ($this->selectedStudent) {
            $this->dailyFollowUpRecords = DailyFollowUp::with([
                'homeworkStatus.translations',
                'studentBehavior.translations',
                'groupSession',
            ])
                ->where('student_id', $this->selectedStudent->id)
                ->get();
        }
    }

    public function render()
    {
        return view('admin.livewire.reports.daily-follow-up-report');
    }
}
