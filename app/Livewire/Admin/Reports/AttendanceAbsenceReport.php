<?php

namespace App\Livewire\Admin\Reports;

use Livewire\Component;
use App\Models\Student;
use App\Models\StudentAttendance;
use App\Models\Group;
use App\Models\GroupSession;
use App\Models\AcademicYear;
use Livewire\WithPagination;
use Carbon\Carbon;
use Mpdf\Mpdf;

class AttendanceAbsenceReport extends Component
{
    use WithPagination;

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
        return $this->getFilteredAttendances()->paginate($this->perPage);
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

    public function generatePdf()
    {
        $attendances = $this->getFilteredAttendances()->get();

        $groupedData = $attendances->groupBy('student_id')->map(function($studentRecords) {
            $student = $studentRecords->first()->student;
            
            return [
                'student' => [
                    'id' => $student->id ?? '-',
                    'name' => $student->name ?? '-',
                ],
                'records' => $studentRecords->map(function($record) {
                    return [
                        'session' => $record->session ? [
                            'session_date' => $record->session->session_date,
                            'teacher' => $record->session->teacher->name ?? '-',
                            'subject' => $record->session->subject->name ?? '-',
                        ] : null,
                        'active' => $record->active,
                    ];
                })->filter(function($record) {
                    return $record['session'] !== null;
                })->sortBy('session.session_date')->values()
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

            $html = view('admin.pages.reports.print.attendance-absence', [
                'student' => (object)$studentData['student'],
                'records' => $studentData['records'],
                'selectedMonth' => $this->selectedMonth,
                'billingMonths' => $this->billingMonths,
                'title' => __('Student Attendance Report'),
                'username' => auth()->user()->name,
            ])->render();

            $mpdf->WriteHTML($html);
        }

        $pdfContent = $mpdf->Output('', 'S');
        $pdfBase64 = base64_encode($pdfContent);
        $fileName = __('Student Attendance Report') . '.pdf';
        $this->dispatch('showPdf', ['pdfData' => $pdfBase64, 'fileName' => $fileName]);
    }

    public function render()
    {
        $attendanceRecords = $this->attendanceRecords;
        
        return view('admin.livewire.reports.attendance-absence-report', [
            'attendanceRecords' => $attendanceRecords
        ]);
    }
}