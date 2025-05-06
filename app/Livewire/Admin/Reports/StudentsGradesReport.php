<?php

namespace App\Livewire\Admin\Reports;

use Livewire\Component;
use App\Models\Student;
use App\Models\ExamGrades;
use App\Models\Group;
use App\Models\AcademicYear;
use App\Models\ExamEnrollment;
use Barryvdh\DomPDF\Facade\Pdf;
use Carbon\Carbon;
use Livewire\WithPagination;

class StudentsGradesReport extends Component
{
    use WithPagination;

    public $groups, $academicYears = [];
    public $selectedMonth;
    public $selectedAcademicYearId;
    public $selectedGroupId;
    public $selectedExamId;
    public $filteredGroups = [];
    public $filteredStudents = [];
    public $filteredExams = [];
    public $student_id = [];
    public $gradesRecords = [];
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

        $this->gradesRecords = ExamGrades::with([
                'exam_enrollment.group',
                'exam_enrollment.subject.grades',
                'exam_enrollment.teacher',
                'exam_enrollment.subject',
                'exam_enrollment.grades.grade_settings',
                'student',
            ])
            ->whereHas('exam_enrollment')
            ->whereHas('student')
            ->get()
            ->map(function ($examGrade) {
                return $this->formatGradeRecord($examGrade);
            })
            ->sortBy(function ($record) {
                return $record->student->name ?? '';
            });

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
        $this->gradesRecords = [];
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

        return $query->paginate($this->perPage)
            ->through(function ($examGrade) {
                return $this->formatGradeRecord($examGrade);
            });
    }

    public function fetchGrades()
    {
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
            })
            ->where('academic_year_id', $this->selectedAcademicYearId);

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

        $this->gradesRecords = $query->get()
            ->map(function ($examGrade) {
                $subject = $examGrade->exam_enrollment->subject;

                if ($examGrade->grade === null) {
                    return (object)[
                        'exam_grade' => $examGrade,
                        'grade_color' => '#ffffff',
                        'grade_name' => __('the student did not attend the exam'),
                        'student' => $examGrade->student,
                        'exam_date' => $examGrade->exam_enrollment->test_date ?? null,
                        'grade_value' => '-',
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
            })
            ->sortBy(function ($record) {
                return $record->student->name;
            });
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
            ];
        }

        $grading = $subject ? $subject->calcGrade($examGrade->grade) : ['color' => null, 'name' => null];
        
        $gradeName = null;
        $gradeColor = null;

        if ($examGrade->exam_enrollment->grades ?? false) {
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
            'student' => $examGrade->student ?? null,
            'exam_date' => $examGrade->exam_enrollment->test_date ?? null,
            'grade_value' => $examGrade->grade,
        ];
    }

    public function render()
    {
        $paginatedGradesRecords = $this->paginatedGradesRecords;
        $this->dispatch('updatePrintData', $this->gradesRecords);
        
        return view('admin.livewire.reports.students-grades-report', [
            'paginatedGradesRecords' => $paginatedGradesRecords
        ]);
    }
}