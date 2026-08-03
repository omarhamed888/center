<?php

namespace App\Livewire\Admin\Reports;

use Livewire\Component;
use App\Models\Student;
use App\Models\ExamGrades;
use App\Models\Group;
use App\Models\GroupSession;
use App\Models\AcademicYear;
use App\NestApi\NestReportsAdminBridge;
use Mpdf\Mpdf;
use Livewire\WithPagination;
use Illuminate\Pagination\LengthAwarePaginator;
use Carbon\Carbon;
use Illuminate\Support\Facades\URL;

class FullReport extends Component
{
    use WithPagination;
    use NestReportsAdminBridge;

    public $groups, $academicYears = [];
    public $from_date, $to_date;
    public $selectedAcademicYearId;
    public $selectedGroupId;
    public $selectedSessionId;
    public $filteredGroups = [];
    public $filteredStudents = [];
    public $student_id = [];
    public $followUpRecords = [];
    public $studentName;
    public $perPage = 10;
    public $gradesPerPage = 10;
    public $selectedMonth;
    public $billingMonths = [];

    protected $paginationTheme = 'bootstrap';

    public function mount()
    {
        $this->academicYears = AcademicYear::where('active', 1)
            ->withTranslation()
            ->whereHas('groups')
            ->get();

        $this->selectedAcademicYearId = request()->integer('academic_year_id') ?: null;
        $this->selectedGroupId = request()->integer('group_id') ?: null;

        if ($this->selectedAcademicYearId) {
            $academicYear = AcademicYear::find($this->selectedAcademicYearId);
            $this->generateBillingMonths($academicYear);

            $this->filteredGroups = Group::withTranslation()
                ->whereHas('group_sessions', function ($query) {
                    $query->where('academic_year_id', $this->selectedAcademicYearId);
                })
                ->where('academic_year_id', $this->selectedAcademicYearId)
                ->get();
        }

        if ($this->selectedGroupId) {
            $this->filteredStudents = Student::whereHas('student_group', function ($query) {
                $query->where('group_id', $this->selectedGroupId)
                    ->where('academic_year_id', $this->selectedAcademicYearId);
            })->get();
        }
    }

    public function selectAcademicYear($id)
    {
        $this->selectedAcademicYearId = $id;
        $this->resetPage();

        $this->selectedGroupId = null;
        $this->student_id = [];
        $this->filteredGroups = [];
        $this->filteredStudents = [];
        $this->groups = null;
        $this->from_date = null;
        $this->to_date = null;
        $this->selectedMonth = null;

        $academicYear = AcademicYear::find($id);
        $this->generateBillingMonths($academicYear);

        $this->filteredGroups = Group::withTranslation()
            ->with(['group_sessions'])
            ->whereHas('group_sessions', function ($q) use ($id) {
                $q->where('academic_year_id', $id);
            })->where('academic_year_id', $id)->get();
        $this->dispatch('updateSelect2Options', $this->filteredStudents);
    }

    public function selectGroup($id)
    {
        $this->selectedGroupId = $id;
        $this->student_id = [];
        $this->resetPage();

        $this->filteredStudents = Student::whereHas('student_group', function ($query) use ($id) {
            $query->where('group_id', $id);
            $query->where('academic_year_id', $this->selectedAcademicYearId);
        })->get();

        $this->dispatch('updateSelect2Options', $this->filteredStudents);
    }

    public function getFullRecordsProperty()
    {
        if ($this->nestReportsEnabled()) {
            return $this->loadNestFullSessions();
        }

        if (!$this->selectedGroupId) {
            return new LengthAwarePaginator([], 0, $this->perPage);
        }

        $studentsQuery = Student::whereHas('student_group', function ($query) {
            $query->where('group_id', $this->selectedGroupId);
            $query->where('academic_year_id', $this->selectedAcademicYearId);
        });

        if ($this->student_id && !in_array('all', $this->student_id)) {
            $studentsQuery->whereIn('id', $this->student_id);
        }

        $students = $studentsQuery->orderBy('name')->get();
        $sessionsQuery = GroupSession::query()
            ->where('academic_year_id', $this->selectedAcademicYearId)
            ->where('group_id', $this->selectedGroupId);

        if ($this->selectedMonth) {
            $sessionsQuery->whereYear('session_date', Carbon::parse($this->selectedMonth)->year)
                ->whereMonth('session_date', Carbon::parse($this->selectedMonth)->month);
        }

        $sessionCount = (clone $sessionsQuery)->count();
        $total = $students->count() * $sessionCount;
        $currentPage = LengthAwarePaginator::resolveCurrentPage();
        $offset = ($currentPage - 1) * $this->perPage;
        $allSessions = [];

        if ($sessionCount > 0 && $offset < $total) {
            $studentIndex = intdiv($offset, $sessionCount);
            $sessionOffset = $offset % $sessionCount;
            $remaining = $this->perPage;

            while ($remaining > 0 && $studentIndex < $students->count()) {
                $student = $students->values()->get($studentIndex);
                $take = min($remaining, $sessionCount - $sessionOffset);
                $sessions = (clone $sessionsQuery)
                    ->with([
                        'student_attendance' => fn ($query) => $query->where('student_id', $student->id),
                        'daily_follow_up' => fn ($query) => $query->where('student_id', $student->id),
                        'daily_follow_up.homeworkStatus',
                        'daily_follow_up.studentBehavior',
                        'daily_follow_up.dailyStudy',
                        'teacher' => fn ($query) => $query->withTrashed(),
                        'subject' => fn ($query) => $query->withTrashed(),
                    ])
                    ->orderBy('session_date', 'desc')
                    ->offset($sessionOffset)
                    ->limit($take)
                    ->get();

                foreach ($sessions as $session) {
                    $allSessions[] = [
                        'session_date' => $session->session_date,
                        'teacher' => $session->teacher,
                        'subject' => $session->subject,
                        'student' => $student,
                        'attendance' => $session->student_attendance->firstWhere('student_id', $student->id),
                        'daily_follow_up' => $session->daily_follow_up->firstWhere('student_id', $student->id),
                    ];
                }

                $remaining -= $sessions->count();
                $studentIndex++;
                $sessionOffset = 0;

                if ($sessions->isEmpty()) {
                    break;
                }
            }
        }

        return new LengthAwarePaginator(
            $allSessions,
            $total,
            $this->perPage,
            $currentPage,
            ['path' => LengthAwarePaginator::resolveCurrentPath()]
        );
    }

    protected function loadNestFullSessions(): LengthAwarePaginator
    {
        if (! $this->selectedGroupId) {
            return new LengthAwarePaginator([], 0, $this->perPage);
        }

        $studentIds = null;
        if ($this->student_id && ! in_array('all', $this->student_id, true)) {
            $studentIds = implode(',', array_map('strval', $this->student_id));
        }

        $payload = $this->nestFullReport(request(), [
            'academic_year_id' => $this->selectedAcademicYearId,
            'group_id' => $this->selectedGroupId,
            'month' => $this->selectedMonth,
            'student_ids' => $studentIds,
            'page' => $this->getPage(),
            'per_page' => $this->perPage,
            'grades_page' => 1,
            'grades_per_page' => 1,
        ]);

        $sessionsBlock = is_array($payload['sessions'] ?? null) ? $payload['sessions'] : [];
        $rows = collect($sessionsBlock['data'] ?? [])->map(function (mixed $row) {
            if (! is_array($row)) {
                return [
                    'session_date' => null,
                    'teacher' => null,
                    'subject' => null,
                    'student' => null,
                    'attendance' => null,
                    'daily_follow_up' => null,
                ];
            }

            $sessionDate = null;
            if (is_string($row['session_date'] ?? null) && $row['session_date'] !== '') {
                $sessionDate = Carbon::parse($row['session_date']);
            }

            $active = $row['attendance_active'] ?? null;

            return [
                'session_date' => $sessionDate,
                'teacher' => (object) ['name' => $row['teacher_name'] ?? null],
                'subject' => (object) ['name' => $row['subject_name'] ?? null],
                'student' => (object) [
                    'id' => isset($row['student_id']) ? (string) $row['student_id'] : null,
                    'name' => $row['student_name'] ?? null,
                ],
                'attendance' => (object) [
                    'active' => $active === true || $active === 1 || $active === '1' ? 1 : 0,
                ],
                'daily_follow_up' => (object) [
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
                ],
            ];
        });

        $meta = is_array($sessionsBlock['meta'] ?? null) ? $sessionsBlock['meta'] : [];
        $total = (int) ($meta['total'] ?? $rows->count());
        $perPage = (int) ($meta['per_page'] ?? $this->perPage);
        $page = (int) ($meta['page'] ?? $this->getPage());

        return new LengthAwarePaginator($rows->all(), $total, max(1, $perPage), max(1, $page), [
            'path' => request()->url(),
            'pageName' => 'page',
        ]);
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

    public function selectMonth($month)
    {
        $this->selectedMonth = $month;
        $this->resetPage();
    }

    public function getGradesRecordsProperty()
    {
        if ($this->nestReportsEnabled()) {
            return $this->loadNestFullGrades();
        }

        if (!$this->selectedGroupId) {
            return new LengthAwarePaginator([], 0, $this->gradesPerPage);
        }

        $query = ExamGrades::with([
                'exam_enrollment.group',
                'exam_enrollment.subject.grades',
                'exam_enrollment.teacher',
                'exam_enrollment.subject',
                'exam_enrollment.grades.grade_settings',
                'student',
            ])
            ->whereHas('exam_enrollment', function ($query) {
                $query->where('group_id', $this->selectedGroupId);
                $query->where('academic_year_id', $this->selectedAcademicYearId);
                
                if ($this->selectedMonth) {
                    $query->whereYear('test_date', Carbon::parse($this->selectedMonth)->year)
                        ->whereMonth('test_date', Carbon::parse($this->selectedMonth)->month);
                }
            })
            ->where('academic_year_id', $this->selectedAcademicYearId);

        $query->whereHas('student');

        if ($this->student_id && !in_array('all', $this->student_id)) {
            $query->whereIn('student_id', $this->student_id);
        }

        return $query
            ->join('students', 'exam_grades.student_id', '=', 'students.id')
            ->select('exam_grades.*')
            ->reorder('students.name')
            ->paginate($this->gradesPerPage, ['*'], 'gradesPage')
            ->through(function ($examGrade) {
                $subject = $examGrade->exam_enrollment?->subject;

                if ($examGrade->grade === null) {
                    return (object)[
                        'exam_grade' => $examGrade,
                        'grade_color' => '#ffffff',
                        'grade_name' => __('the student did not attend the exam'),
                        'student' => $examGrade->student,
                        'exam_date' => $examGrade->exam_enrollment?->test_date,
                        'grade_value' => 0,
                    ];
                }

                $grading = $subject ? $subject->calcGrade($examGrade->grade) : ['color' => null, 'name' => null];
                $gradeName = null;
                $gradeColor = null;

                if ($examGrade->exam_enrollment->grades) {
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
                    'student' => $examGrade->student,
                    'exam_date' => $examGrade->exam_enrollment?->test_date,
                    'grade_value' => $examGrade->grade,
                ];
            });
    }

    protected function loadNestFullGrades(): LengthAwarePaginator
    {
        if (! $this->selectedGroupId) {
            return new LengthAwarePaginator([], 0, $this->gradesPerPage);
        }

        $studentIds = null;
        if ($this->student_id && ! in_array('all', $this->student_id, true)) {
            $studentIds = implode(',', array_map('strval', $this->student_id));
        }

        $gradesPage = max(1, (int) LengthAwarePaginator::resolveCurrentPage('gradesPage'));

        $payload = $this->nestFullReport(request(), [
            'academic_year_id' => $this->selectedAcademicYearId,
            'group_id' => $this->selectedGroupId,
            'month' => $this->selectedMonth,
            'student_ids' => $studentIds,
            'page' => 1,
            'per_page' => 1,
            'grades_page' => $gradesPage,
            'grades_per_page' => $this->gradesPerPage,
        ]);

        $gradesBlock = is_array($payload['grades'] ?? null) ? $payload['grades'] : [];
        $rows = collect($gradesBlock['data'] ?? [])->map(function (mixed $row) {
            if (! is_array($row)) {
                return (object) [
                    'exam_grade' => null,
                    'grade_color' => '#ffffff',
                    'grade_name' => null,
                    'student' => null,
                    'exam_date' => null,
                    'grade_value' => 0,
                ];
            }

            $gradeValue = $row['grade_value'] ?? null;

            return (object) [
                'exam_grade' => (object) [
                    'grade' => $gradeValue,
                    'exam_enrollment' => (object) [
                        'name' => $row['exam_name'] ?? null,
                        'test_date' => $row['exam_date'] ?? null,
                        'final_grade' => null,
                        'teacher' => (object) ['name' => $row['teacher_name'] ?? null],
                        'subject' => (object) ['name' => $row['subject_name'] ?? null],
                    ],
                ],
                'grade_color' => $row['grade_color'] ?? '#ffffff',
                'grade_name' => $row['grade_name'] ?? null,
                'student' => (object) [
                    'id' => isset($row['student_id']) ? (string) $row['student_id'] : null,
                    'name' => $row['student_name'] ?? null,
                ],
                'exam_date' => $row['exam_date'] ?? null,
                'grade_value' => $gradeValue === null ? 0 : $gradeValue,
            ];
        });

        $meta = is_array($gradesBlock['meta'] ?? null) ? $gradesBlock['meta'] : [];
        $total = (int) ($meta['total'] ?? $rows->count());
        $perPage = (int) ($meta['per_page'] ?? $this->gradesPerPage);
        $page = (int) ($meta['page'] ?? $gradesPage);

        return new LengthAwarePaginator($rows, $total, max(1, $perPage), max(1, $page), [
            'path' => request()->url(),
            'pageName' => 'gradesPage',
        ]);
    }

    public function getExportUrlProperty()
    {
        return URL::temporarySignedRoute(
            auth()->getDefaultDriver() . '.detailes-student-report.export',
            now()->addMinutes(10),
            array_filter([
                'academic_year_id' => $this->selectedAcademicYearId,
                'group_id' => $this->selectedGroupId,
                'month' => $this->selectedMonth,
                'student_ids' => in_array('all', $this->student_id) ? null : implode(',', $this->student_id),
            ], fn ($value) => $value !== null && $value !== '')
        );
    }
    
    public function generatePdf()
    {
        set_time_limit(120);

        $students = Student::whereHas('student_group', function ($query) {
            $query->where('group_id', $this->selectedGroupId);
            $query->where('academic_year_id', $this->selectedAcademicYearId);
        });

        if ($this->student_id && !in_array('all', $this->student_id)) {
            $students->whereIn('id', $this->student_id);
        }

        $students = $students->get()->sortBy('name');

        $group = Group::with(['study_class'])->find($this->selectedGroupId);
        
        $gradesQuery = ExamGrades::with([
                'exam_enrollment.group',
                'exam_enrollment.subject.grades',
                'exam_enrollment.teacher',
                'exam_enrollment.subject',
                'exam_enrollment.grades.grade_settings',
                'student',
            ])
            ->whereHas('exam_enrollment', function ($query) {
                $query->where('group_id', $this->selectedGroupId);
                $query->where('academic_year_id', $this->selectedAcademicYearId);
                
                if ($this->selectedMonth) {
                    $query->whereYear('test_date', Carbon::parse($this->selectedMonth)->year)
                        ->whereMonth('test_date', Carbon::parse($this->selectedMonth)->month);
                }
            })
            ->where('academic_year_id', $this->selectedAcademicYearId);

        if ($this->student_id && !in_array('all', $this->student_id)) {
            $gradesQuery->whereIn('student_id', $this->student_id);
        }

        $gradesRecords = $gradesQuery->get()
            ->map(function ($examGrade) {
                $subject = $examGrade->exam_enrollment->subject;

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

                $grading = $subject->calcGrade($examGrade->grade);
                $gradeName = null;
                $gradeColor = null;

                if ($examGrade->exam_enrollment->grades) {
                    foreach ($examGrade->exam_enrollment->grades as $grade) {
                        if ($examGrade->grade >= $grade->min_value && $examGrade->grade <= $grade->max_value) {
                            $gradeName = $grade->grade_settings->translations->first()?->name;
                            $gradeColor = $grade->grade_settings->color;
                            break;
                        }
                    }
                }

                return (object)[
                    'exam_grade' => $examGrade,
                    'grade_color' => $gradeColor ?? $grading['color'] ?? null,
                    'grade_name' => $gradeName ?? $grading['name'] ?? null,
                    'student' => $examGrade->student,
                    'exam_date' => $examGrade->exam_enrollment->test_date ?? null,
                    'grade_value' => $examGrade->grade,
                ];
            });

        $mpdf = new Mpdf([
            'mode' => 'utf-8',
            'format' => 'A4',
            'default_font' => 'dejavusans',
            'tempDir' => storage_path('temp/mpdf'),
        ]);

        foreach ($students as $student) {
            $sessionsQuery = GroupSession::with([
                    'students' => function ($q) use ($student) {
                        $q->where('student_id', $student->id);
                    },
                    'student_attendance' => function ($q) use ($student) {
                        $q->where('student_id', $student->id);
                    },
                    'daily_follow_up' => function ($q) use ($student) {
                        $q->where('student_id', $student->id);
                    },
                    'teacher',
                    'subject'
                ])
                ->where('academic_year_id', $this->selectedAcademicYearId)
                ->where('group_id', $this->selectedGroupId);

            if ($this->selectedMonth) {
                $sessionsQuery->whereYear('session_date', Carbon::parse($this->selectedMonth)->year)
                            ->whereMonth('session_date', Carbon::parse($this->selectedMonth)->month);
            }

            $sessions = $sessionsQuery->get();

            $filteredSessions = $sessions->map(function ($session) use ($student) {
                return [
                    'session_date' => $session->session_date,
                    'teacher' => $session->teacher,
                    'subject' => $session->subject,
                    'student' => $student,
                    'attendance' => $session->student_attendance->first(),
                    'daily_follow_up' => $session->daily_follow_up->first(),
                ];
            });

            $studentGrades = $gradesRecords->where('student.id', $student->id);

            $html = view('admin.pages.reports.print.full-report', [
                'student' => $student,
                'sessions' => $filteredSessions,
                'grades' => $studentGrades,
                'group' => $group,
                'title' => __('Full Student Report'),
                'username' => auth()->user()->name,
                'selectedMonth' => $this->selectedMonth ? $this->getMonthName($this->selectedMonth) : null,
            ])->render();

            $mpdf->WriteHTML($html);

            if ($student !== $students->last()) {
                $mpdf->AddPage();
            }
        }

        $pdfContent = $mpdf->Output('', 'S');
        $pdfBase64 = base64_encode($pdfContent);
        $fileName = __('Full Student Report') . ($this->selectedMonth ? ' - ' . $this->getMonthName($this->selectedMonth) : '') . '.pdf';
        $this->dispatch('showPdf', ['pdfData' => $pdfBase64, 'fileName' => $fileName]);
    }

    public function render()
    {
        return view('admin.livewire.reports.full-report', [
            'paginatedRecords' => $this->fullRecords,
            'gradesRecords' => $this->gradesRecords,
        ]);
    }
}
