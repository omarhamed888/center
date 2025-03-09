<?php

namespace App\Livewire\Admin\Reports;

use Livewire\Component;
use App\Models\Student;
use App\Models\Group;
use App\Models\AcademicYear;
use App\Models\DailyFollowUp;

class DailyFollowUpReport extends Component
{
    public $groups, $academicYears = [];
    public $from_date, $to_date;
    public $selectedAcademicYearId;
    public $selectedGroupId;
    public $filteredGroups = [];
    public $filteredStudents = [];
    public $student_id = [];
    public $dailyFollowUpRecords = [];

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
        $this->dailyFollowUpRecords = [];
        $this->groups = null;
        $this->from_date = null;
        $this->to_date = null;

        $this->filteredGroups = Group::withTranslation()
            ->with(['group_sessions'])
            ->whereHas('group_sessions', function ($q) use ($id) {
                $q->where('academic_year_id', $id);
            })
            ->whereHas('student_group')
            ->get();
        $this->dispatch('updateSelect2Options', $this->filteredStudents);
    }

    public function selectGroup($id)
    {
        $this->selectedGroupId = $id;

        $this->filteredStudents = Student::whereHas('student_group', function ($query) use ($id) {
            $query->where('group_id', $id)
                ->where('academic_year_id', $this->selectedAcademicYearId);
        })->get();

        $this->dispatch('updateSelect2Options', $this->filteredStudents);

        $this->fetchDailyFollowUp();
    }

    public function fetchDailyFollowUp()
    {
        if ($this->from_date && $this->to_date && $this->to_date < $this->from_date) {
            toastr()->error(__('The "To Date" must be a day after the "From Date".'));
            return $this->dailyFollowUpRecords = [];
        }

        if ($this->selectedGroupId) {
            $query = DailyFollowUp::with([
                'homeworkStatus.translations',
                'studentBehavior.translations',
                'groupSession',
                'student',
            ])
                ->where('academic_year_id', $this->selectedAcademicYearId)
                ->whereHas('groupSession', function ($query) {
                    $query->where('group_id', $this->selectedGroupId);
                    $query->where('academic_year_id', $this->selectedAcademicYearId);
                });

            if ($this->student_id && !in_array('all', $this->student_id)) {
                $query->whereIn('student_id', $this->student_id);
            }

            if ($this->from_date) {
                $query->whereHas('groupSession', function ($subQuery) {
                    $subQuery->whereDate('session_date', '>=', $this->from_date);
                    $subQuery->where('group_id', $this->selectedGroupId);
                    $subQuery->where('academic_year_id', $this->selectedAcademicYearId);
                });
            }

            if ($this->to_date) {
                $query->whereHas('groupSession', function ($subQuery) {
                    $subQuery->whereDate('session_date', '<=', $this->to_date);
                    $subQuery->where('group_id', $this->selectedGroupId);
                    $subQuery->where('academic_year_id', $this->selectedAcademicYearId);
                });
            }

            $this->dailyFollowUpRecords = $query->get()->sortBy(function ($record) {
                return $record->student->name;
            });
        } else {
            $this->dailyFollowUpRecords = [];
        }
    }

    public function updatedFromDate()
    {
        $this->fetchDailyFollowUp();
    }

    public function updatedToDate()
    {
        $this->fetchDailyFollowUp();
    }

    public function render()
    {
        $this->dispatch('updatePrintData', $this->dailyFollowUpRecords);
        return view('admin.livewire.reports.daily-follow-up-report');
    }
}
