<?php

namespace App\Livewire\Admin\Reports;

use Livewire\Component;
use App\Models\Student;
use App\Models\Group;
use App\Models\AcademicYear;
use App\Models\DailyFollowUp;
use Livewire\WithPagination;
use Carbon\Carbon;
use Mpdf\Mpdf;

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
        return $this->getFilteredFollowUps()->paginate($this->perPage);
    }

    protected function getFilteredFollowUps()
    {
        $query = DailyFollowUp::with([
            'homeworkStatus',
            'studentBehavior',
            'dailyStudy',
            'groupSession.teacher',
            'groupSession.subject',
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

        return $query;
    }

    public function generatePdf()
    {
        $followUps = $this->getFilteredFollowUps()->get();

        $groupedData = $followUps->groupBy('student_id')->map(function($studentRecords) {
            $student = $studentRecords->first()->student;
            
            return [
                'student' => [
                    'id' => $student->id ?? '-',
                    'name' => $student->name ?? '-',
                ],
                'records' => $studentRecords->map(function($record) {
                    return [
                        'group_session' => $record->groupSession ? [
                            'session_date' => $record->groupSession->session_date,
                            'teacher' => $record->groupSession->teacher->name ?? '-',
                            'subject' => $record->groupSession->subject->name ?? '-',
                        ] : null,
                        'homework_status' => [
                            'name' => $record->homeworkStatus->name ?? '-',
                            'color' => $record->homeworkStatus->color ?? '#ffffff',
                        ],
                        'student_behavior' => [
                            'name' => $record->studentBehavior->name ?? '-',
                            'color' => $record->studentBehavior->color ?? '#ffffff',
                        ],
                        'daily_study' => $record->dailyStudy ? [
                            'name' => $record->dailyStudy->name ?? '-',
                            'color' => $record->dailyStudy->color ?? '#ffffff',
                        ] : null,
                    ];
                })->filter(function($record) {
                    return $record['group_session'] !== null;
                })->sortBy('group_session.session_date')->values()
            ];
        })->sortBy('student.name')->values();

        $mpdf = new Mpdf([
            'mode' => 'utf-8',
            'format' => 'A4',
            'default_font' => 'dejavusans',
            'tempDir' => storage_path('tmp'),
        ]);

        foreach ($groupedData as $index => $studentData) {
            if ($index > 0) {
                $mpdf->AddPage();
            }

            $html = view('admin.pages.reports.print.daily-follow-up', [
                'student' => (object)$studentData['student'],
                'records' => $studentData['records'],
                'selectedMonth' => $this->selectedMonth,
                'billingMonths' => $this->billingMonths,
                'title' => __('Daily Follow-Up Report'),
                'username' => auth()->user()->name,
            ])->render();

            $mpdf->WriteHTML($html);
        }

        $pdfContent = $mpdf->Output('', 'S');
        $pdfBase64 = base64_encode($pdfContent);
        $fileName = __('Daily Follow-Up Report') . '.pdf';
        $this->dispatch('showPdf', ['pdfData' => $pdfBase64, 'fileName' => $fileName]);
    }

    public function render()
    {
        $dailyFollowUpRecords = $this->dailyFollowUpRecords;
        
        return view('admin.livewire.reports.daily-follow-up-report', [
            'dailyFollowUpRecords' => $dailyFollowUpRecords
        ]);
    }
}