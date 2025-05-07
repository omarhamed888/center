<?php

namespace App\Livewire\Admin\Reports;

use Livewire\Component;
use App\Models\Student;
use App\Models\ExamGrades;
use App\Models\Group;
use App\Models\GroupSession;
use App\Models\AcademicYear;
use Mpdf\Mpdf;
use Livewire\WithPagination;
use Illuminate\Pagination\LengthAwarePaginator;

class FullReport extends Component
{
    use WithPagination;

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

    protected $paginationTheme = 'bootstrap';

    public function mount()
    {
        $this->academicYears = AcademicYear::where('active', 1)->withTranslation()->get();
    }

    public function selectAcademicYear($id)
    {
        $this->selectedAcademicYearId = $id;
        $this->resetPage();

        $this->selectedGroupId = null;
        $this->student_id = null;
        $this->filteredGroups = [];
        $this->filteredStudents = [];
        $this->groups = null;
        $this->from_date = null;
        $this->to_date = null;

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
        $this->resetPage();

        $this->filteredStudents = Student::whereHas('student_group', function ($query) use ($id) {
            $query->where('group_id', $id);
            $query->where('academic_year_id', $this->selectedAcademicYearId);
        })->get();

        $this->dispatch('updateSelect2Options', $this->filteredStudents);
    }

    public function getFullRecordsProperty()
    {
        if (!$this->selectedGroupId) {
            return new LengthAwarePaginator([], 0, $this->perPage);
        }

        $group = Group::with(['study_class'])
            ->find($this->selectedGroupId);
        if (!$group) {
            return new LengthAwarePaginator([], 0, $this->perPage);
        }

        $studentsQuery = Student::whereHas('student_group', function ($query) {
            $query->where('group_id', $this->selectedGroupId);
            $query->where('academic_year_id', $this->selectedAcademicYearId);
        });

        if ($this->student_id && !in_array('all', $this->student_id)) {
            $studentsQuery->whereIn('id', $this->student_id);
        }

        $students = $studentsQuery->get()->sortBy('name');

        $allSessions = [];

        foreach ($students as $student) {
            $session = GroupSession::with([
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

            if ($this->student_id && !in_array('all', $this->student_id)) {
                $session->whereHas('students', function ($q) {
                    $q->whereIn('student_id', $this->student_id);
                });
            }

            $sessions = $session->get();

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
            
            $limitedSessions = $filteredSessions->take($this->perPage);

            $allSessions = array_merge($allSessions, $limitedSessions->all());
        }

        $currentPage = LengthAwarePaginator::resolveCurrentPage();
        $currentItems = array_slice($allSessions, ($currentPage - 1) * $this->perPage, $this->perPage);
        
        return new LengthAwarePaginator(
            $currentItems,
            count($allSessions),
            $this->perPage,
            $currentPage,
            ['path' => LengthAwarePaginator::resolveCurrentPath()]
        );
    }

    public function getGradesRecordsProperty()
    {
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
            })
            ->where('academic_year_id', $this->selectedAcademicYearId);

        if ($this->student_id && !in_array('all', $this->student_id)) {
            $query->whereIn('student_id', $this->student_id);
        }

        $grades = $query->get()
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
            })
            ->sortBy(function ($record) {
                return $record->student->name;
            })
            ->values()
            ->all();

        $currentPage = LengthAwarePaginator::resolveCurrentPage('gradesPage');
        $currentItems = array_slice($grades, ($currentPage - 1) * $this->gradesPerPage, $this->gradesPerPage);
        
        return new LengthAwarePaginator(
            $currentItems,
            count($grades),
            $this->gradesPerPage,
            $currentPage,
            [
                'path' => LengthAwarePaginator::resolveCurrentPath(),
                'pageName' => 'gradesPage',
            ]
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
                $sessions = GroupSession::with([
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
                    ->where('group_id', $this->selectedGroupId)
                    ->get();
        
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
                ])->render();
        
                $mpdf->WriteHTML($html);
        
                if ($student !== $students->last()) {
                    $mpdf->AddPage();
                }
            }
        
            $pdfContent = $mpdf->Output('', 'S');
            $pdfBase64 = base64_encode($pdfContent);
            $fileName = __('Full Student Report') . '.pdf';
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