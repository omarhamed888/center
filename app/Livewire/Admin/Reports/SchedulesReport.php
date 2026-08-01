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
    public $schedulesData = [];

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

    public function updatedSelectedGroupId()
    {
        $this->preparePrintData();
    }

    public function preparePrintData()
    {
        $query = GroupSchedule::with([
                'group.classroom',
                'group.academic_year',
                'subject' => fn ($query) => $query->withTrashed(),
            ])
            ->whereHas('group')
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

        $this->schedulesData = $query->get()->map(function($schedule) {
            return [
                'group_name' => $schedule->group?->name ?? __('N/A'),
                'group' => [
                    'name' => $schedule->group?->name ?? __('N/A'),
                    'classroom' => [
                        'name' => $schedule->group?->classroom?->name
                    ]
                ],
                'subject' => [
                    'name' => $schedule->subject?->name
                ],
                'day_of_week' => $schedule->day_of_week,
                'start_time' => $schedule->start_time,
                'end_time' => $schedule->end_time
            ];
        })->toArray();

        $this->dispatch('updatePrintData', $this->schedulesData);
    }

    public function getSchedulesProperty()
    {
        $this->preparePrintData();
        
        return GroupSchedule::with([
                'group.classroom',
                'group.academic_year',
                'subject' => fn ($query) => $query->withTrashed(),
            ])
            ->whereHas('group')
            ->when($this->selectedAcademicYearId, function($query) {
                $query->whereHas('group', function($q) {
                    $q->where('academic_year_id', $this->selectedAcademicYearId);
                });
            })
            ->when($this->selectedGroupId, function($query) {
                $query->where('group_id', $this->selectedGroupId);
            })
            ->orderBy('day_of_week')
            ->orderBy('start_time')
            ->paginate($this->perPage);
    }

    public function render()
    {
        return view('admin.livewire.reports.schedules-report', [
            'schedules' => $this->schedules
        ]);
    }
}
