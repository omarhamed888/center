<?php

namespace App\Livewire\Admin\Reports;

use Livewire\Component;
use App\Models\Student;
use App\Models\StudentAttendance;
use App\Models\Group;
use App\Models\GroupSession;
use App\Models\AcademicYear;
use App\NestApi\NestReportsAdminBridge;
use Livewire\WithPagination;
use Carbon\Carbon;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\Facades\URL;

class AttendanceAbsenceReport extends Component
{
    use WithPagination;
    use NestReportsAdminBridge;

    public $groups, $academicYears = [];
    public $selectedMonth;
    public $selectedAcademicYearId;
    public $selectedGroupId;
    public $selectedSessionId;
    public $filteredGroups = [];
    public $filteredStudents = [];
    public $student_id = [];
    public $groupSessions = [];
    public $billingMonths = [];
    public $perPage = 10;
    public $attendanceStatus = 'all';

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
        $this->selectedSessionId = null;
        $this->student_id = [];
        $this->filteredGroups = [];
        $this->filteredStudents = [];
        $this->groups = null;
        $this->selectedMonth = null;
        $this->resetPage();

        $academicYear = AcademicYear::find($id);
        $this->generateBillingMonths($academicYear);

        $this->filteredGroups = Group::withTranslation()
            ->with(['group_sessions'])
            ->whereHas('group_sessions', function ($q) use ($id) {
                $q->where('academic_year_id', $id);
            })
            ->whereHas('student_group')->get();
    }

    public function selectGroup($id)
    {
        $this->selectedGroupId = $id;
        $this->selectedSessionId = null;
        $this->student_id = [];
        $this->resetPage();

        $this->updateGroupSessions();

        $this->filteredStudents = Student::whereHas('student_group', function ($query) use ($id) {
            $query->where('group_id', $id);
            $query->where('academic_year_id', $this->selectedAcademicYearId);
        })->get();

        $this->dispatch('updateSelect2Options', $this->filteredStudents);
    }

    public function selectSession($id)
    {
        $this->selectedSessionId = $id;
        $this->resetPage();
    }

    public function selectMonth($month)
    {
        $this->selectedMonth = $month;
        $this->selectedSessionId = null;
        $this->resetPage();

        if ($this->selectedGroupId) {
            $this->updateGroupSessions();
        }
    }

    protected function updateGroupSessions()
    {
        $query = GroupSession::where([
            'group_id' => $this->selectedGroupId,
            'academic_year_id' => $this->selectedAcademicYearId
        ]);

        if ($this->selectedMonth) {
            $query->whereYear('session_date', Carbon::parse($this->selectedMonth)->year)
                  ->whereMonth('session_date', Carbon::parse($this->selectedMonth)->month);
        }

        $this->groupSessions = $query->get();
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

    public function getAttendanceRecordsProperty()
    {
        if ($this->nestReportsEnabled()) {
            return $this->loadNestAttendanceRecords();
        }

        return $this->getFilteredAttendances()->paginate($this->perPage);
    }

    protected function loadNestAttendanceRecords(): LengthAwarePaginator
    {
        $studentIds = null;
        if ($this->student_id && ! in_array('all', $this->student_id, true)) {
            $studentIds = implode(',', array_map('strval', $this->student_id));
        }

        $payload = $this->nestAttendanceAbsenceReport(request(), [
            'academic_year_id' => $this->selectedAcademicYearId,
            'group_id' => $this->selectedGroupId,
            'session_id' => $this->selectedSessionId,
            'month' => $this->selectedMonth,
            'student_ids' => $studentIds,
            'attendance_status' => $this->attendanceStatus,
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

            $active = ! empty($row['active']) || ($row['attendance_status'] ?? null) === 'present';

            return (object) [
                'id' => (string) ($row['id'] ?? ''),
                'active' => $active ? 1 : 0,
                'student' => (object) [
                    'id' => isset($row['student_id']) ? (string) $row['student_id'] : null,
                    'name' => $row['student_name'] ?? null,
                ],
                'session' => (object) [
                    'session_date' => $sessionDate,
                    'teacher' => (object) ['name' => $row['teacher_name'] ?? null],
                    'subject' => (object) ['name' => $row['subject_name'] ?? null],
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

    public function selectAttendanceStatus($status)
    {
        $this->attendanceStatus = $status;
        $this->resetPage();
    }

    protected function getFilteredAttendances()
    {
        $query = StudentAttendance::with(['session.teacher', 'session.subject', 'student'])
            ->select('student_attendances.*')
            ->whereHas('session')
            ->whereHas('student')
            ->when($this->selectedAcademicYearId, function($query) {
                $query->whereHas('session', function($subQuery) {
                    $subQuery->where('academic_year_id', $this->selectedAcademicYearId);
                });
            })
            ->when($this->selectedGroupId, function($query) {
                $query->whereHas('session', function($subQuery) {
                    $subQuery->where('group_id', $this->selectedGroupId);
                });
            })
            ->join('students', 'student_attendances.student_id', '=', 'students.id')
            ->orderBy('students.name', 'asc');

        if ($this->student_id && !in_array('all', $this->student_id)) {
            $query->whereIn('student_id', $this->student_id);
        }

        if ($this->selectedSessionId) {
            $query->whereHas('session', function($subQuery) {
                $subQuery->where('id', $this->selectedSessionId);
            });
        }

        if ($this->selectedMonth) {
            $query->whereHas('session', function($subQuery) {
                $subQuery->whereYear('session_date', Carbon::parse($this->selectedMonth)->year)
                        ->whereMonth('session_date', Carbon::parse($this->selectedMonth)->month);
            });
        }

        if ($this->attendanceStatus !== 'all') {
            $query->where('student_attendances.active', $this->attendanceStatus === 'present' ? 1 : 0);
        }

        return $query;
    }

    public function getExportUrlProperty()
    {
        // PDF export stays on Laravel signed route.
        return URL::temporarySignedRoute(
            auth()->getDefaultDriver() . '.attendance-absence.export',
            now()->addMinutes(10),
            array_filter([
                'academic_year_id' => $this->selectedAcademicYearId,
                'group_id' => $this->selectedGroupId,
                'session_id' => $this->selectedSessionId,
                'month' => $this->selectedMonth,
                'student_ids' => in_array('all', $this->student_id) ? null : implode(',', $this->student_id),
                'status' => $this->attendanceStatus,
            ], fn ($value) => $value !== null && $value !== '')
        );
    }

    public function render()
    {
        $attendanceRecords = $this->attendanceRecords;

        return view('admin.livewire.reports.attendance-absence-report', [
            'attendanceRecords' => $attendanceRecords
        ]);
    }
}
