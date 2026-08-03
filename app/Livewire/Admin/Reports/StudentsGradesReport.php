<?php

namespace App\Livewire\Admin\Reports;

use Livewire\Component;
use App\Models\Student;
use App\Models\ExamGrades;
use App\Models\Group;
use App\Models\AcademicYear;
use App\Models\ExamEnrollment;
use App\NestApi\NestReportsAdminBridge;
use Carbon\Carbon;
use Livewire\WithPagination;
use Illuminate\Pagination\LengthAwarePaginator;
use Mpdf\Mpdf;

class StudentsGradesReport extends Component
{
    use WithPagination;
    use NestReportsAdminBridge;

    public $groups, $academicYears = [];
    public $selectedMonth;
    public $selectedAcademicYearId;
    public $selectedGroupId;
    public $selectedExamId;
    public $filteredGroups = [];
    public $filteredStudents = [];
    public $filteredExams = [];
    public $student_id = [];
    public $hasGrades = false;
    public $minGrade;
    public $maxGrade;
    public $billingMonths = [];
    public $perPage = 10;

    protected $paginationTheme = 'bootstrap';

    public function mount()
    {
        $this->academicYears = AcademicYear::where('active', 1)
            ->withTranslation()
            ->whereHas('groups')
            ->get();

        $this->loadInitialData();
    }

    protected function loadInitialData()
    {
        $this->filteredExams = ExamEnrollment::with(['group', 'subject', 'teacher'])
            ->orderBy('test_date', 'desc')
            ->get();

        $this->filteredGroups = Group::withTranslation()
            ->with(['exam_enrollment'])
            ->whereHas('exam_enrollment')
            ->whereHas('student_group')
            ->get();

        $this->fetchGrades();
    }

    public function selectAcademicYear($id)
    {
        $this->selectedAcademicYearId = $id;
        $this->selectedGroupId = null;
        $this->student_id = [];
        $this->filteredGroups = [];
        $this->filteredStudents = [];
        $this->hasGrades = false;
        $this->groups = null;
        $this->selectedMonth = null;
        $this->filteredExams = [];
        $this->selectedExamId = null;
        $this->resetPage();

        $academicYear = AcademicYear::find($id);
        $this->generateBillingMonths($academicYear);

        $this->filteredGroups = Group::withTranslation()
            ->with(['exam_enrollment'])
            ->whereHas('exam_enrollment', function ($q) use ($id) {
                $q->where('academic_year_id', $id);
            })
            ->whereHas('student_group')
            ->get();
            
        $this->dispatch('updateSelect2Options', $this->filteredStudents);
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

    public function selectGroup($groupId)
    {
        $this->selectedGroupId = $groupId;
        $this->resetPage();

        $this->groups = Group::with(['study_class', 'classroom', 'academic_year'])
            ->find($groupId);

        $this->filteredStudents = Student::whereHas('student_group', function ($query) use ($groupId) {
            $query->where('group_id', $groupId);
            $query->where('academic_year_id', $this->selectedAcademicYearId);
        })->get();

        $this->filteredExams = ExamEnrollment::where('group_id', $groupId)
            ->where('academic_year_id', $this->selectedAcademicYearId)
            ->get();

        $this->dispatch('updateSelect2Options', $this->filteredStudents);
        $this->fetchGrades();
    }

    public function selectExam($examId)
    {
        $this->selectedExamId = $examId;
        $this->resetPage();
        $this->fetchGrades();
    }

    public function selectMonth($month)
    {
        $this->selectedMonth = $month;
        $this->resetPage();
        $this->fetchGrades();
    }

    public function getPaginatedGradesRecordsProperty()
    {
        if ($this->nestReportsEnabled()) {
            return $this->loadNestGradesRecords();
        }

        return $this->getFilteredGradesQuery()
            ->paginate($this->perPage)
            ->through(function ($examGrade) {
                return $this->formatGradeRecord($examGrade);
            });
    }

    protected function loadNestGradesRecords(): LengthAwarePaginator
    {
        $studentIds = null;
        if ($this->student_id && ! in_array('all', $this->student_id, true)) {
            $studentIds = implode(',', array_map('strval', $this->student_id));
        }

        $payload = $this->nestStudentsGradesReport(request(), [
            'academic_year_id' => $this->selectedAcademicYearId,
            'group_id' => $this->selectedGroupId,
            'exam_id' => $this->selectedExamId,
            'month' => $this->selectedMonth,
            'student_ids' => $studentIds,
            'min_grade' => $this->minGrade,
            'max_grade' => $this->maxGrade,
            'page' => $this->getPage(),
            'per_page' => $this->perPage,
        ]);

        $rows = collect($payload['data'] ?? [])->map(fn (mixed $row) => $this->mapNestGradeRow($row));

        $meta = is_array($payload['meta'] ?? null) ? $payload['meta'] : [];
        $total = (int) ($meta['total'] ?? $rows->count());
        $perPage = (int) ($meta['per_page'] ?? $this->perPage);
        $page = (int) ($meta['page'] ?? $this->getPage());

        return new LengthAwarePaginator($rows, $total, max(1, $perPage), max(1, $page), [
            'path' => request()->url(),
            'pageName' => 'page',
        ]);
    }

    protected function mapNestGradeRow(mixed $row): object
    {
        if (! is_array($row)) {
            return (object) [
                'exam_grade' => null,
                'grade_color' => '#ffffff',
                'grade_name' => null,
                'student' => null,
                'exam_date' => null,
                'grade_value' => '-',
                'group_name' => __('Unknown Group'),
            ];
        }

        $gradeValue = $row['grade_value'] ?? null;
        $attend = ! empty($row['attend']);

        return (object) [
            'exam_grade' => (object) [
                'grade' => $gradeValue,
                'attend' => $attend,
                'exam_enrollment' => (object) [
                    'name' => $row['exam_name'] ?? null,
                    'test_date' => $row['exam_date'] ?? null,
                    'teacher' => (object) ['name' => $row['teacher_name'] ?? null],
                    'subject' => (object) ['name' => $row['subject_name'] ?? null],
                    'group' => (object) ['name' => $row['group_name'] ?? __('Unknown Group')],
                ],
            ],
            'grade_color' => $row['grade_color'] ?? '#ffffff',
            'grade_name' => $row['grade_name'] ?? null,
            'student' => (object) [
                'id' => isset($row['student_id']) ? (string) $row['student_id'] : null,
                'name' => $row['student_name'] ?? null,
            ],
            'exam_date' => $row['exam_date'] ?? null,
            'grade_value' => $gradeValue === null ? '-' : $gradeValue,
            'group_name' => $row['group_name'] ?? __('Unknown Group'),
        ];
    }

    protected function getFilteredGradesQuery()
    {
        $query = ExamGrades::with([
            'exam_enrollment.group',
            'exam_enrollment.subject.grades',
            'exam_enrollment.teacher',
            'exam_enrollment.subject',
            'exam_enrollment.grades.grade_settings',
            'student',
        ])
        ->whereHas('exam_enrollment') 
        ->whereHas('student');

        if (!$this->selectedAcademicYearId || !$this->selectedGroupId) {
            return $query->whereRaw('1 = 0');
        }

        if ($this->selectedAcademicYearId) {
            $query->whereHas('exam_enrollment', function ($query) {
                $query->where('academic_year_id', $this->selectedAcademicYearId);
            })
            ->where('academic_year_id', $this->selectedAcademicYearId);
        }

        if ($this->selectedGroupId) {
            $query->whereHas('exam_enrollment', function ($query) {
                $query->where('group_id', $this->selectedGroupId);
            });
        }

        if ($this->student_id && !in_array('all', $this->student_id)) {
            $query->whereIn('student_id', $this->student_id);
        }

        if ($this->selectedExamId) {
            $query->whereHas('exam_enrollment', function ($query) {
                $query->where('id', $this->selectedExamId);
            });
        }

        if ($this->selectedMonth) {
            $query->whereHas('exam_enrollment', function ($query) {
                $query->whereYear('test_date', Carbon::parse($this->selectedMonth)->year)
                    ->whereMonth('test_date', Carbon::parse($this->selectedMonth)->month);
            });
        }

        if ($this->minGrade !== null && $this->minGrade !== '') {
            $query->where('grade', '>=', $this->minGrade);
        }

        if ($this->maxGrade !== null && $this->maxGrade !== '') {
            $query->where('grade', '<=', $this->maxGrade);
        }

        return $query;
    }

    public function fetchGrades()
    {
        if ($this->nestReportsEnabled()) {
            if (! $this->selectedAcademicYearId || ! $this->selectedGroupId) {
                $this->hasGrades = false;

                return;
            }

            $studentIds = null;
            if ($this->student_id && ! in_array('all', $this->student_id, true)) {
                $studentIds = implode(',', array_map('strval', $this->student_id));
            }

            $payload = $this->nestStudentsGradesReport(request(), [
                'academic_year_id' => $this->selectedAcademicYearId,
                'group_id' => $this->selectedGroupId,
                'exam_id' => $this->selectedExamId,
                'month' => $this->selectedMonth,
                'student_ids' => $studentIds,
                'min_grade' => $this->minGrade,
                'max_grade' => $this->maxGrade,
                'page' => 1,
                'per_page' => 1,
            ]);
            $meta = is_array($payload['meta'] ?? null) ? $payload['meta'] : [];
            $this->hasGrades = ((int) ($meta['total'] ?? 0)) > 0
                || (is_array($payload['data'] ?? null) && count($payload['data']) > 0);

            return;
        }

        $this->hasGrades = $this->getFilteredGradesQuery()->exists();
    }

    public function generatePdf()
    {
        $records = $this->getFilteredGradesQuery()
            ->get()
            ->map(fn ($examGrade) => $this->formatGradeRecord($examGrade))
            ->groupBy('group_name');

        if ($records->isEmpty()) {
            return;
        }

        $mpdf = new Mpdf([
            'mode' => 'utf-8',
            'format' => 'A4',
            'default_font' => 'dejavusans',
        ]);

        $pages = $records->flatMap(function ($groupRecords, $groupName) {
            return $groupRecords->chunk(100)->map(function ($chunk) use ($groupName) {
                return [
                    'group_name' => $groupName,
                    'records' => $chunk,
                ];
            });
        })->values();

        foreach ($pages as $pageIndex => $page) {
            $html = view('admin.pages.reports.print.students-grades', [
                'data' => $page['records'],
                'title' => __('Students Grades Report'),
                'username' => auth()->user()->name,
                'currentGroup' => $page['group_name'],
            ])->render();

            $mpdf->WriteHTML($html);

            if ($pageIndex < $pages->count() - 1) {
                $mpdf->AddPage();
            }
        }

        $this->dispatch('showPdf', [
            'pdfData' => base64_encode($mpdf->Output('', 'S')),
            'fileName' => __('Students Grades Report') . '.pdf',
        ]);
    }

    public function updatedMinGrade()
    {
        $this->resetPage();
        $this->fetchGrades();
    }

    public function updatedMaxGrade()
    {
        $this->resetPage();
        $this->fetchGrades();
    }

    protected function formatGradeRecord($examGrade)
    {
        if (!$examGrade->exam_enrollment) {
            return (object)[
                'exam_grade' => $examGrade,
                'grade_color' => '#ffffff',
                'grade_name' => __('Exam enrollment not found'),
                'student' => $examGrade->student ?? null,
                'exam_date' => null,
                'grade_value' => '-',
                'group_name' => __('Unknown Group'),
            ];
        }

        $subject = $examGrade->exam_enrollment->subject ?? null;

        if ($examGrade->grade === null) {
            return (object)[
                'exam_grade' => $examGrade,
                'grade_color' => '#ffffff',
                'grade_name' => __('the student did not attend the exam'),
                'student' => $examGrade->student ?? null,
                'exam_date' => $examGrade->exam_enrollment->test_date ?? null,
                'grade_value' => '-',
                'group_name' => $examGrade->exam_enrollment->group?->name ?? __('Unknown Group'),
            ];
        }

        $grading = $subject ? $subject->calcGrade($examGrade->grade) : ['color' => null, 'name' => null];
        
        $gradeName = null;
        $gradeColor = null;

        if ($examGrade->exam_enrollment->grades ?? false) {
            foreach ($examGrade->exam_enrollment->grades as $grade) {
                if ($examGrade->grade >= $grade->min_value && $examGrade->grade <= $grade->max_value) {
                    $gradeName = $grade->grade_settings?->translations->first()?->name;
                    $gradeColor = $grade->grade_settings?->color;
                    break;
                }
            }
        }

        return (object)[
            'exam_grade' => $examGrade,
            'grade_color' => $gradeColor ?? $grading['color'] ?? null,
            'grade_name' => $gradeName ?? $grading['name'] ?? null,
            'student' => $examGrade->student ?? null,
            'exam_date' => $examGrade->exam_enrollment->test_date ?? null,
            'grade_value' => $examGrade->grade,
            'group_name' => $examGrade->exam_enrollment->group?->name ?? __('Unknown Group'),
        ];
    }

    public function render()
    {
        $paginatedGradesRecords = $this->paginatedGradesRecords;

        return view('admin.livewire.reports.students-grades-report', [
            'paginatedGradesRecords' => $paginatedGradesRecords
        ]);
    }
}
