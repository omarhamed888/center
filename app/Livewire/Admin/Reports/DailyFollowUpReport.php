<?php

namespace App\Livewire\Admin\Reports;

use Livewire\Component;
use App\Models\Student;
use App\Models\Group;
use App\Models\AcademicYear;
use App\Models\DailyFollowUp;
use Livewire\WithPagination;
use Carbon\Carbon;

class DailyFollowUpReport extends Component
{
    use WithPagination;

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
        $query = DailyFollowUp::with([
            'homeworkStatus',
            'studentBehavior',
            'dailyStudy',
            'groupSession',
            'student',
        ]);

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

        return $query->paginate($this->perPage);
    }

    public function render()
    {
        $dailyFollowUpRecords = $this->dailyFollowUpRecords;
        
        $printData = $dailyFollowUpRecords->getCollection()->map(function ($record) {
            return [
                'id' => $record->id,
                'student' => [
                    'id' => $record->student->id,
                    'name' => $record->student->name,
                ],
                'group_session' => [
                    'id' => $record->groupSession->id,
                    'session_date' => $record->groupSession->session_date,
                    'teacher' => [
                        'name' => $record->groupSession->teacher->name,
                    ],
                    'subject' => [
                        'name' => $record->groupSession->subject->name,
                    ],
                ],
                'homework_status' => [
                    'name' => $record->homeworkStatus->name,
                    'color' => $record->homeworkStatus->color,
                ],
                'student_behavior' => [
                    'name' => $record->studentBehavior->name,
                    'color' => $record->studentBehavior->color,
                ],
                'daily_study' => $record->dailyStudy ? [
                    'name' => $record->dailyStudy->name,
                    'color' => $record->dailyStudy->color,
                ] : null,
            ];
        })->toArray();

        $this->dispatch('updatePrintData', $printData);
        
        return view('admin.livewire.reports.daily-follow-up-report', [
            'dailyFollowUpRecords' => $dailyFollowUpRecords
        ]);
    }
}