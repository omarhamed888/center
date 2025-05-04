<?php

namespace App\Livewire\Admin\Reports;

use Livewire\Component;
use App\Models\Student;
use App\Models\ExamGrades;
use App\Models\Group;
use App\Models\GroupSession;
use App\Models\AcademicYear;
use Mpdf\Mpdf;
use Carbon\Carbon;
use App\Models\StudentTransactionDetail;
use Livewire\WithPagination;
use App\Models\GradeSettings;

class MonthlyStudentReport extends Component
{
    use WithPagination;

    public $academicYears = [];
    public $selectedAcademicYearId;
    public $selectedGroupId;
    public $filteredGroups = [];
    public $filteredStudents = [];
    public $student_id = [];
    public $fullRecords = [];
    public $studentReports = [];
    public $billingMonths = [];
    public $selectedMonth;
    public $perPage = 10;

    protected $paginationTheme = 'bootstrap';

    public function mount()
    {
        $this->academicYears = AcademicYear::where('active', 1)
            ->withTranslation()
            ->get(['id', 'name', 'start_date', 'end_date']);
    }

    public function selectAcademicYear($id)
    {
        $this->resetExcept('academicYears', 'perPage');
        $this->selectedAcademicYearId = $id;

        $academicYear = AcademicYear::find($id, ['start_date', 'end_date']);
        if ($academicYear) {
            $this->setMonthsBetween($academicYear->start_date, $academicYear->end_date);
        }

        $this->filteredGroups = Group::withTranslation()
            ->whereHas('group_sessions', fn($q) => $q->where('academic_year_id', $id))
            ->where('academic_year_id', $id)
            ->get(['id', 'name']);
    }

    protected function setMonthsBetween($startDate, $endDate)
    {
        $start = Carbon::parse($startDate)->startOfMonth();
        $end = Carbon::parse($endDate)->endOfMonth();
        $this->billingMonths = [];

        while ($start <= $end) {
            $monthKey = $start->format('Y-m');
            $monthNumber = $start->format('m');
            $this->billingMonths[$monthKey] = YEAR_MONTHS[$monthNumber - 1];
            $start->addMonth();
        }
    }

    public function selectGroup($id)
    {
        $this->selectedGroupId = $id;
        $this->fetchStudents();
        $this->fetchData();
    }

    protected function fetchStudents()
    {
        $this->filteredStudents = Student::whereHas('student_group', fn($query) => 
            $query->where('group_id', $this->selectedGroupId)
                ->where('academic_year_id', $this->selectedAcademicYearId)
        )->get(['id', 'name', 'phone']);

        $this->dispatch('updateSelect2Options', $this->filteredStudents);
    }

    public function monthChanged($month)
    {
        $this->selectedMonth = $month;
        $this->fetchData();
    }

    public function fetchData()
    {
        if (!$this->selectedGroupId) {
            $this->fullRecords = [];
            $this->studentReports = [];
            return;
        }

        $students = Student::whereHas('student_group', fn($query) => 
            $query->where('group_id', $this->selectedGroupId)
                ->where('academic_year_id', $this->selectedAcademicYearId)
        )
        ->when($this->student_id && !in_array('all', $this->student_id), fn($query) => 
            $query->whereIn('id', $this->student_id)
        )
        ->orderBy('name')
        ->paginate($this->perPage, ['id', 'name', 'phone']);

        $group = Group::with('study_class:id,name')
            ->find($this->selectedGroupId, ['id', 'study_class_id']);

        $this->processStudentData($students, $group);
        $this->fetchGrades();
    }

    protected function processStudentData($students, $group)
    {
        $fullRecords = [];
        $studentReports = [];

        foreach ($students as $student) {
            $sessions = $this->getStudentSessions($student->id);
            $filteredSessions = $this->filterSessions($sessions, $student);
            
            $absentDays = $filteredSessions->filter(fn($s) => 
                $s['attendance'] && !$s['attendance']->active
            )->count();

            $paymentStatus = $this->getPaymentStatus($student->id);

            $studentReports[$student->id] = [
                'absentDays' => $absentDays,
                'presentDays' => $filteredSessions->count() - $absentDays,
                'missingHomework' => $this->getAttendanceRating($absentDays),
                'homeworkRating' => $this->getAttendanceRating($absentDays),
                'behaviorRating' => $this->getAttendanceRating($absentDays),
                'paymentStatus' => $paymentStatus
            ];

            $fullRecords[$student->id] = [
                'sessions' => $filteredSessions,
                'studentName' => $student->name,
                'studentId' => $student->id,
                'group' => $group,
            ];
        }

        $this->fullRecords = $fullRecords;
        $this->studentReports = $studentReports;
    }

    protected function getStudentSessions($studentId)
    {
        $query = GroupSession::with([
            'student_attendance' => fn($q) => $q->where('student_id', $studentId),
            'daily_follow_up' => fn($q) => $q->where('student_id', $studentId),
            'teacher:id,name',
            'subject:id,name'
        ])
        ->where('academic_year_id', $this->selectedAcademicYearId)
        ->where('group_id', $this->selectedGroupId);

        if ($this->selectedMonth) {
            $startDate = Carbon::parse($this->selectedMonth)->startOfMonth();
            $endDate = Carbon::parse($this->selectedMonth)->endOfMonth();
            $query->whereBetween('session_date', [$startDate, $endDate]);
        }

        return $query->get();
    }

    protected function filterSessions($sessions, $student)
    {
        return $sessions->map(function ($session) use ($student) {
            return [
                'session_date' => $session->session_date,
                'teacher' => $session->teacher,
                'subject' => $session->subject,
                'student' => $student,
                'attendance' => $session->student_attendance->first(),
                'daily_follow_up' => $session->daily_follow_up->first(),
            ];
        });
    }

    protected function getPaymentStatus($studentId)
    {
        if (!$this->selectedMonth) {
            return 'لم يتم الدفع';
        }

        $transaction = StudentTransactionDetail::where('student_id', $studentId)
            ->whereHas('transaction', fn($query) => 
                $query->where('group_id', $this->selectedGroupId)
                    ->where('academic_year_id', $this->selectedAcademicYearId)
                    ->where('billing_month', $this->selectedMonth)
            )
            ->first(['remain']);

        return $transaction && $transaction->remain == 0 ? 'تم الدفع' : 'لم يتم الدفع';
    }

    public function getAttendanceRating($absentDays)
    {
        return match (true) {
            $absentDays <= 4 => 'ممتاز',
            $absentDays <= 7 => 'جيد جدا',
            $absentDays <= 12 => 'جيد',
            default => 'ضعيف',
        };
    }

    public function fetchGrades()
    {
        if (!$this->selectedGroupId) {
            $this->gradesRecords = collect();
            return;
        }

        $query = ExamGrades::with([
            'exam_enrollment:id,group_id,academic_year_id,test_date,name,final_grade',
            'exam_enrollment.subject:id',
            'exam_enrollment.subject.grades:id,subject_id,min_value,max_value,grade_settings_id',
            'exam_enrollment.subject.grades.grade_settings:id,color,name',
            'student:id,name',
        ])
        ->whereHas('exam_enrollment', fn($query) => 
            $query->where('group_id', $this->selectedGroupId)
                ->where('academic_year_id', $this->selectedAcademicYearId)
                ->when($this->selectedMonth, fn($q) => 
                    $q->whereBetween('test_date', [
                        Carbon::parse($this->selectedMonth)->startOfMonth(),
                        Carbon::parse($this->selectedMonth)->endOfMonth()
                    ])
                )
        )
        ->where('academic_year_id', $this->selectedAcademicYearId);

        if ($this->student_id && !in_array('all', $this->student_id)) {
            $query->whereIn('student_id', $this->student_id);
        }

        $this->gradesRecords = $query->get()
            ->map(function ($examGrade) {
                if ($examGrade->grade === null) {
                    return (object)[
                        'exam_grade' => $examGrade,
                        'grade_color' => '#ffffff',
                        'grade_name' => __('the student did not attend the exam'),
                        'student' => $examGrade->student,
                        'exam_date' => $examGrade->exam_enrollment->test_date ?? null,
                        'grade_value' => 0,
                    ];
                }

                $gradeName = null;
                $gradeColor = null;

                foreach ($examGrade->exam_enrollment->subject->grades ?? [] as $grade) {
                    if ($grade && $examGrade->grade >= $grade->min_value && $examGrade->grade <= $grade->max_value) {
                        $gradeName = $grade->grade_settings->name ?? null;
                        $gradeColor = $grade->grade_settings->color ?? null;
                        break;
                    }
                }

                return (object)[
                    'exam_grade' => $examGrade,
                    'grade_color' => $gradeColor,
                    'grade_name' => $gradeName,
                    'student' => $examGrade->student,
                    'exam_date' => $examGrade->exam_enrollment->test_date ?? null,
                    'grade_value' => $examGrade->grade,
                ];
            })
            ->sortBy('student.name');
    }

    public function generatePdf()
    {
        $students = Student::whereHas('student_group', fn($query) => 
            $query->where('group_id', $this->selectedGroupId)
                ->where('academic_year_id', $this->selectedAcademicYearId)
        )
        ->when($this->student_id && !in_array('all', $this->student_id), fn($query) => 
            $query->whereIn('id', $this->student_id)
        )
        ->orderBy('name')
        ->get(['id', 'name', 'phone']);

        $group = Group::with('study_class:id,name')
            ->find($this->selectedGroupId, ['id', 'study_class_id']);

        $this->generatePdfContent($students, $group);
    }

    protected function generatePdfContent($students, $group)
    {
        $mpdf = new Mpdf([
            'mode' => 'utf-8',
            'format' => 'A4',
            'default_font' => 'dejavusans',
            'tempDir' => storage_path('tmp'),
        ]);

        foreach ($students as $student) {
            $sessions = $this->getStudentSessions($student->id);
            $filteredSessions = $this->filterSessions($sessions, $student);
            
            $gradesForStudent = $this->gradesRecords->where('student.id', $student->id);
            $mostFrequentGrade = $this->getMostFrequentGrade($gradesForStudent);

            $html = view('admin.pages.reports.print.monthly-report', [
                'student' => $student,
                'group' => $group,
                'studyClass' => $group->study_class,
                'selectedMonth' => $this->selectedMonth,
                'billingMonths' => $this->billingMonths,
                'gradesRecords' => $gradesForStudent,
                'mostFrequentGrade' => $mostFrequentGrade,
                'studentReports' => $this->studentReports[$student->id] ?? [],
                'title' => __('Monthly Student Report'),
            ])->render();

            $mpdf->WriteHTML($html);

            if ($student->id !== $students->last()->id) {
                $mpdf->AddPage();
            }
        }

        $pdfContent = $mpdf->Output('', 'S');
        $pdfBase64 = base64_encode($pdfContent);
        $fileName = __('Monthly Student Report') . '.pdf';
        $this->dispatch('showPdf', ['pdfData' => $pdfBase64, 'fileName' => $fileName]);
    }

    public static function getMostFrequentGrade($grades)
    {
        if ($grades->isEmpty()) {
            return '-';
        }
        
        $gradeValues = $grades->map(function($grade) {
            return $grade->grade_value ?? 0;
        });
        
        $averageValue = $gradeValues->avg();
        
        $closestGrade = GradeSettings::orderByRaw('ABS(value - ?)', [$averageValue])
            ->first();
        
        return $closestGrade->name ?? '-';
    }

    public function render()
    {
        return view('admin.livewire.reports.monthly-student-report');
    }
}