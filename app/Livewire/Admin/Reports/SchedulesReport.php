<?php

namespace App\Livewire\Admin\Reports;

use Livewire\Component;
use Livewire\WithPagination;
use App\Models\GroupSchedule;
use App\Models\AcademicYear;
use App\Models\Group;

class SchedulesReport extends Component
{
    use WithPagination;

    public $academicYears = [];
    public $selectedAcademicYearId;
    public $filteredGroups = [];
    public $selectedGroupId;
    public $perPage = 10;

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
        $this->resetPage();

        $this->filteredGroups = Group::withTranslation()
            ->where('academic_year_id', $id)
            ->get();
    }

    public function selectGroup($id)
    {
        $this->selectedGroupId = $id;
        $this->resetPage();
    }

    public function getSchedulesProperty()
    {
        $query = GroupSchedule::with([
                'group.classroom',
                'group.academic_year',
                'subject'
            ])
            ->when($this->selectedAcademicYearId, function($query) {
                $query->whereHas('group', function($q) {
                    $q->where('academic_year_id', $this->selectedAcademicYearId);
                });
            })
            ->when($this->selectedGroupId, function($query) {
                $query->where('group_id', $this->selectedGroupId);
            })
            ->orderBy('day_of_week')
            ->orderBy('start_time');

        return $query->paginate($this->perPage);
    }

    public function render()
    {
        return view('admin.livewire.reports.schedules-report', [
            'schedules' => $this->schedules
        ]);
    }
}