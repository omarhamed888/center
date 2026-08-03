<?php

namespace App\Livewire\Admin\Reports;

use Livewire\Component;
use App\Models\Student;
use App\Models\Group;
use App\Models\AcademicYear;
use App\Models\DailyFollowUp;
use App\NestApi\NestReportsAdminBridge;
use Livewire\WithPagination;
use Carbon\Carbon;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\Facades\URL;

class DailyFollowUpReport extends Component
{
    use WithPagination;
    use NestReportsAdminBridge;

    public $groups, $academicYears = [];
    public $selectedMonth;
    public $selectedAcademicYearId;
    public $selectedGroupId;
    public $filteredGroups = [];
    public $filteredStudents = [];
    public $student_id = [];
    public $perPage = 10;
    public $billingMonths = [];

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
        $this->selectedMonth = null;
        $this->resetPage();

        $academicYear = AcademicYear::find($id);
        $this->generateBillingMonths($academicYear);

        $this->filteredGroups = Group::withTranslation()
            ->with(['group_sessions'])
            ->whereHas('group_sessions', function ($q) use ($id) {
                $q->where('academic_year_id', $id);
            })
            ->whereHas('student_group')
            ->get();

        $this->filteredStudents = [];
    }

    public function selectGroup($id)
    {
        $this->selectedGroupId = $id;
        $this->student_id = [];
        $this->resetPage();

        $this->filteredStudents = Student::whereHas('student_group', function ($query) use ($id) {
            $query->where('group_id', $id)
                ->where('academic_year_id', $this->selectedAcademicYearId);
        })->get();

        $this->dispatch('updateSelect2Options', $this->filteredStudents);
    }

    public function selectMonth($month)
    {
        $this->selectedMonth = $month;
        $this->resetPage();
    }

    protected function generateBillingMonths($academicYear)
    {
        $this->billingMonths = [];
        
        if (!$academicYear) return;

        $start = Carbon::parse($academicYear->start_date)->startOfMonth();
        $end = Carbon::parse($academicYear->end_date)->endOfMonth();

        while ($start <= $end) {
            $monthKey = $start->format('Y-m');
            $monthNumber = $start->format('m');
            $monthName = YEAR_MONTHS[(int)$monthNumber - 1] ?? $start->format('F');
            
            $this->billingMonths[$monthKey] = $monthName;
            $start->addMonth();
        }
    }

    public function getMonthName($monthKey)
    {
        if (!$monthKey) return '';
        
        $monthNumber = (int) Carbon::parse($monthKey)->format('m');
        return YEAR_MONTHS[$monthNumber - 1] ?? Carbon::parse($monthKey)->format('F');
    }

    public function getDailyFollowUpRecordsProperty()
    {
        if ($this->nestReportsEnabled()) {
            return $this->loadNestDailyFollowUpRecords();
        }

        return $this->getFilteredFollowUps()->paginate($this->perPage);
    }

    protected function loadNestDailyFollowUpRecords(): LengthAwarePaginator
    {
        $studentIds = null;
        if ($this->student_id && ! in_array('all', $this->student_id, true)) {
            $studentIds = implode(',', array_map('strval', $this->student_id));
        }

        $payload = $this->nestDailyFollowUpReport(request(), [
            'academic_year_id' => $this->selectedAcademicYearId,
            'group_id' => $this->selectedGroupId,
            'month' => $this->selectedMonth,
            'student_ids' => $studentIds,
            'page' => $this->getPage(),
            'per_page' => $this->perPage,
        ]);

        $rows = collect($payload['data'] ?? [])->map(function (mixed $row) {
            if (! is_array($row)) {
                return (object) [];
            }

            $sessionDate = null;
            if (is_string($row['session_date'] ?? null) && $row['session_date'] !== '') {
                $sessionDate = Carbon::parse($row['session_date']);
            }

            return (object) [
                'id' => (string) ($row['id'] ?? ''),
                'student' => (object) [
                    'id' => isset($row['student_id']) ? (string) $row['student_id'] : null,
                    'name' => $row['student_name'] ?? null,
                ],
                'groupSession' => (object) [
                    'session_date' => $sessionDate,
                    'teacher' => (object) ['name' => $row['teacher_name'] ?? null],
                    'subject' => (object) ['name' => $row['subject_name'] ?? null],
                ],
                'homeworkStatus' => (object) [
                    'name' => $row['homework_status_name'] ?? null,
                    'color' => '',
                ],
                'studentBehavior' => (object) [
                    'name' => $row['student_behavior_name'] ?? null,
                    'color' => '',
                ],
                'dailyStudy' => (object) [
                    'name' => $row['daily_study_name'] ?? null,
                    'color' => '',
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

    protected function getFilteredFollowUps()
    {
        $query = DailyFollowUp::with([
            'homeworkStatus' => fn ($query) => $query->withTrashed(),
            'studentBehavior' => fn ($query) => $query->withTrashed(),
            'dailyStudy' => fn ($query) => $query->withTrashed(),
            'groupSession.teacher' => fn ($query) => $query->withTrashed(),
            'groupSession.subject' => fn ($query) => $query->withTrashed(),
            'student' => fn ($query) => $query->withTrashed(),
        ])->whereHas('groupSession')
            ->whereHas('student', fn ($query) => $query->withTrashed());

        if ($this->selectedAcademicYearId) {
            $query->where('academic_year_id', $this->selectedAcademicYearId);
        }

        if ($this->selectedGroupId) {
            $query->whereHas('groupSession', function ($query) {
                $query->where('group_id', $this->selectedGroupId);
            });
        }

        if ($this->selectedMonth) {
            $query->whereHas('groupSession', function ($query) {
                $query->whereYear('session_date', Carbon::parse($this->selectedMonth)->year)
                      ->whereMonth('session_date', Carbon::parse($this->selectedMonth)->month);
            });
        }

        if ($this->student_id && !in_array('all', $this->student_id)) {
            $query->whereIn('student_id', $this->student_id);
        }
        return $query;
    }

    public function getExportUrlProperty()
    {
        return URL::temporarySignedRoute(
            auth()->getDefaultDriver() . '.daily-follow-up.export',
            now()->addMinutes(10),
            array_filter([
                'academic_year_id' => $this->selectedAcademicYearId,
                'group_id' => $this->selectedGroupId,
                'month' => $this->selectedMonth,
                'student_ids' => in_array('all', $this->student_id) ? null : implode(',', $this->student_id),
            ], fn ($value) => $value !== null && $value !== '')
        );
    }

    public function render()
    {
        $dailyFollowUpRecords = $this->dailyFollowUpRecords;
        
        return view('admin.livewire.reports.daily-follow-up-report', [
            'dailyFollowUpRecords' => $dailyFollowUpRecords
        ]);
    }
}
