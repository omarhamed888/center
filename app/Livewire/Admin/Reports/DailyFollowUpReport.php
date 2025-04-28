<?php

namespace App\Livewire\Admin\Reports;

use Livewire\Component;
use App\Models\Student;
use App\Models\Group;
use App\Models\AcademicYear;
use App\Models\DailyFollowUp;
use Livewire\WithPagination;

class DailyFollowUpReport extends Component
{
    use WithPagination;

    public $groups, $academicYears = [];
    public $from_date, $to_date;
    public $selectedAcademicYearId;
    public $selectedGroupId;
    public $filteredGroups = [];
    public $filteredStudents = [];
    public $student_id = [];
    public $perPage = 10;
    public $search = '';

    protected $paginationTheme = 'bootstrap';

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
        $this->student_id = [];
        $this->filteredGroups = [];
        $this->filteredStudents = [];
        $this->groups = null;
        $this->from_date = null;
        $this->to_date = null;
        $this->resetPage();

        $this->filteredGroups = Group::withTranslation()
            ->with(['group_sessions'])
            ->whereHas('group_sessions', function ($q) use ($id) {
                $q->where('academic_year_id', $id);
            })
            ->whereHas('student_group')
            ->get();
    }

    public function selectGroup($id)
    {
        $this->selectedGroupId = $id;
        $this->resetPage();

        $this->filteredStudents = Student::whereHas('student_group', function ($query) use ($id) {
            $query->where('group_id', $id)
                ->where('academic_year_id', $this->selectedAcademicYearId);
        })->get();
    }

    public function getDailyFollowUpRecordsProperty()
    {
        if (!$this->selectedGroupId) {
            return DailyFollowUp::query()->paginate($this->perPage); // Return empty paginator
        }

        if ($this->from_date && $this->to_date && $this->to_date < $this->from_date) {
            toastr()->error(__('The "To Date" must be a day after the "From Date".'));
            return DailyFollowUp::query()->paginate($this->perPage); // Return empty paginator
        }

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
            });
        }

        if ($this->to_date) {
            $query->whereHas('groupSession', function ($subQuery) {
                $subQuery->whereDate('session_date', '<=', $this->to_date);
            });
        }

        if ($this->search) {
            $query->whereHas('student', function($q) {
                $q->where('name', 'like', '%'.$this->search.'%');
            });
        }

        return $query->paginate($this->perPage);
    }

    public function render()
    {
        $dailyFollowUpRecords = $this->dailyFollowUpRecords;
        
        // Only dispatch if we have records
        if ($dailyFollowUpRecords->isNotEmpty()) {
            $this->dispatch('updatePrintData', $dailyFollowUpRecords->toArray());
        }
        
        return view('admin.livewire.reports.daily-follow-up-report', [
            'dailyFollowUpRecords' => $dailyFollowUpRecords
        ]);
    }
}