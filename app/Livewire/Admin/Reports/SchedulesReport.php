<?php

namespace App\Livewire\Admin\Reports;

use Livewire\Component;
use Livewire\WithPagination;
use App\Models\GroupSchedule;
use App\Models\AcademicYear;
use App\Models\Group;
use App\NestApi\NestReportsAdminBridge;
use Illuminate\Pagination\LengthAwarePaginator;

class SchedulesReport extends Component
{
    use WithPagination;
    use NestReportsAdminBridge;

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
        if ($this->nestReportsEnabled()) {
            $this->schedulesData = $this->loadNestSchedulesForPrint();
            $this->dispatch('updatePrintData', $this->schedulesData);

            return;
        }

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

    /**
     * @return list<array<string, mixed>>
     */
    protected function loadNestSchedulesForPrint(): array
    {
        $page = 1;
        $all = [];

        do {
            $payload = $this->nestSchedulesReport(request(), [
                'academic_year_id' => $this->selectedAcademicYearId,
                'group_id' => $this->selectedGroupId,
                'page' => $page,
                'per_page' => 100,
            ]);
            $rows = is_array($payload['data'] ?? null) ? $payload['data'] : [];
            foreach ($rows as $row) {
                if (! is_array($row)) {
                    continue;
                }
                $all[] = [
                    'group_name' => $row['group_name'] ?? __('N/A'),
                    'group' => [
                        'name' => $row['group_name'] ?? __('N/A'),
                        'classroom' => [
                            'name' => $row['classroom_name'] ?? null,
                        ],
                    ],
                    'subject' => [
                        'name' => $row['subject_name'] ?? null,
                    ],
                    'day_of_week' => $row['day_of_week'] ?? null,
                    'start_time' => $row['start_time'] ?? null,
                    'end_time' => $row['end_time'] ?? null,
                ];
            }
            $meta = is_array($payload['meta'] ?? null) ? $payload['meta'] : [];
            $lastPage = (int) ($meta['last_page'] ?? 1);
            $page++;
        } while ($page <= $lastPage && $page <= 50);

        return $all;
    }

    public function getSchedulesProperty()
    {
        if ($this->nestReportsEnabled()) {
            return $this->loadNestSchedulesPage();
        }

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

    protected function loadNestSchedulesPage(): LengthAwarePaginator
    {
        $this->preparePrintData();

        $payload = $this->nestSchedulesReport(request(), [
            'academic_year_id' => $this->selectedAcademicYearId,
            'group_id' => $this->selectedGroupId,
            'page' => $this->getPage(),
            'per_page' => $this->perPage,
        ]);

        $rows = collect($payload['data'] ?? [])->map(function (mixed $row) {
            if (! is_array($row)) {
                return (object) [];
            }

            return (object) [
                'id' => (string) ($row['id'] ?? ''),
                'day_of_week' => $row['day_of_week'] ?? null,
                'start_time' => $row['start_time'] ?? null,
                'end_time' => $row['end_time'] ?? null,
                'group' => (object) [
                    'name' => $row['group_name'] ?? null,
                    'classroom' => (object) [
                        'name' => $row['classroom_name'] ?? null,
                    ],
                ],
                'subject' => (object) [
                    'name' => $row['subject_name'] ?? null,
                ],
            ];
        });

        $meta = is_array($payload['meta'] ?? null) ? $payload['meta'] : [];
        $total = (int) ($meta['total'] ?? $rows->count());
        $perPage = (int) ($meta['per_page'] ?? $this->perPage);
        $page = (int) ($meta['page'] ?? $this->getPage());

        return new LengthAwarePaginator($rows, $total, max(1, $perPage), max(1, $page), [
            'path' => request()->url(),
            'pageName' => 'page',
        ]);
    }

    public function render()
    {
        return view('admin.livewire.reports.schedules-report', [
            'schedules' => $this->schedules
        ]);
    }
}
