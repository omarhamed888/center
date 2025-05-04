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

use Illuminate\Support\Facades\Log;

class MonthlyStudentReport extends Component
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
    public $fullRecords = [];
    public $followUpRecords = [];
    public $gradesRecords = [];
    public $studentName;
    public $studentReports = [];
    public $absentDays = [];
    public $missingHomework = [];
    public $homeworkRatings = [];
    public $behaviorRatings = [];
    public $paymentStatuses = [];
    public $billingMonths = [];
    public $selectedMonth;
    public $perPage = 10;

    public function mount()
    {
        $this->academicYears = AcademicYear::where('active', 1)->withTranslation()->get();
    }

    public function selectAcademicYear($id)
    {
        $this->selectedAcademicYearId = $id;
        $this->selectedGroupId = null;
        $this->student_id = null;
        $this->filteredGroups = [];
        $this->filteredStudents = [];
        $this->fullRecords = [];
        $this->gradesRecords = [];
        $this->groups = null;
        $this->from_date = null;
        $this->to_date = null;
        $this->selectedMonth = null;

        $academicYear = AcademicYear::find($id);
        if ($academicYear) {
            $this->setMonthsBetween($academicYear->start_date, $academicYear->end_date);
        }

        $this->filteredGroups = Group::withTranslation()
            ->with(['group_sessions'])
            ->whereHas('group_sessions', function ($q) use ($id) {
                $q->where('academic_year_id', $id);
            })->where('academic_year_id', $id)->get();
        $this->dispatch('updateSelect2Options', $this->filteredStudents);
    }

    public function setMonthsBetween($startDate, $endDate)
    {
        $start = Carbon::parse($startDate)->startOfMonth();
        $end = Carbon::parse($endDate)->endOfMonth();
        $this->billingMonths = [];

        while ($start <= $end) {
            $monthKey = $start->format('Y-m');
            $monthNumber = $start->format('m');
            $monthName = $this->getMonthName($monthNumber);
            $this->billingMonths[$monthKey] = $monthName;
            $start->addMonth();
        }
    }

    public function getMonthName($monthNumber)
    {   
        return $monthNames = YEAR_MONTHS[$monthNumber - 1];
    }

    public function selectGroup($id)
    {
        $this->selectedGroupId = $id;

        $this->filteredStudents = Student::whereHas('student_group', function ($query) use ($id) {
            $query->where('group_id', $id);
            $query->where('academic_year_id', $this->selectedAcademicYearId);
        })->get();

        $this->dispatch('updateSelect2Options', $this->filteredStudents);
    }

    public function fetchFullRecords()
    {
        if ($this->selectedGroupId) {
            $group = Group::with(['study_class'])
                ->find($this->selectedGroupId);
            if (!$group) {
                $this->fullRecords = [];
                $this->studentReports = [];
                return;
            }

            // Log before fetching students
            Log::info('Fetching paginated students for group: ' . $this->selectedGroupId);
            
            // Get only the paginated students
            $students = Student::whereHas('student_group', function ($query) {
                    $query->where('group_id', $this->selectedGroupId);
                    $query->where('academic_year_id', $this->selectedAcademicYearId);
                })
                ->when($this->student_id && !in_array('all', $this->student_id), function($query) {
                    $query->whereIn('id', $this->student_id);
                })
                ->orderBy('name')
                ->paginate($this->perPage);

            // Log the student count and IDs
            Log::info('Fetched ' . $students->count() . ' students for current page', [
                'student_ids' => $students->pluck('id')->toArray(),
                'per_page' => $this->perPage,
                'current_page' => $students->currentPage()
            ]);

            $fullRecords = [];
            $studentReports = [];

            foreach ($students as $student) {
                // Log before fetching sessions for each student
                Log::debug('Fetching sessions for student: ' . $student->id);
                
                $sessionQuery = GroupSession::with([
                        'students',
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
                    $startDate = Carbon::parse($this->selectedMonth)->startOfMonth();
                    $endDate = Carbon::parse($this->selectedMonth)->endOfMonth();
                    $sessionQuery->whereBetween('session_date', [$startDate, $endDate]);
                }

                $sessions = $sessionQuery->get();

                // Log session count for this student
                Log::debug('Fetched ' . $sessions->count() . ' sessions for student: ' . $student->id);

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

                $absentDays = $filteredSessions->filter(function($session) {
                    return $session['attendance'] && $session['attendance']->active == 0;
                })->count();
                
                $missingHomework = $filteredSessions->filter(function($session) {
                    return $session['daily_follow_up'] && $session['daily_follow_up']->homework_status_id == 2;
                })->count();

                $paymentStatus = 'لم يتم الدفع';
                if ($this->selectedMonth) {
                    $transaction = StudentTransactionDetail::where('student_id', $student->id)
                        ->whereHas('transaction', function($query) {
                            $query->where('group_id', $this->selectedGroupId)
                                  ->where('academic_year_id', $this->selectedAcademicYearId)
                                  ->where('billing_month', $this->selectedMonth);
                        })
                        ->first();
    
                    if ($transaction) {
                        $paymentStatus = $transaction->remain == 0 ? 'تم الدفع' : 'لم يتم الدفع';
                    }
                }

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
            
            // Log before fetching grades
            Log::info('Fetching grades for ' . count($fullRecords) . ' students on current page');
            
            // Fetch grades only for the paginated students
            $this->fetchGrades($students->pluck('id')->toArray());
        } else {
            $this->fullRecords = [];
            $this->studentReports = [];
            $this->gradesRecords = [];
        }
    }

    public function fetchGrades($studentIds = [])
    {
        if ($this->selectedGroupId) {
            // Log the student IDs being fetched
            Log::info('Fetching grades for students: ' . implode(', ', $studentIds));
            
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
                        $startDate = Carbon::parse($this->selectedMonth)->startOfMonth();
                        $endDate = Carbon::parse($this->selectedMonth)->endOfMonth();
                        $query->whereBetween('test_date', [$startDate, $endDate]);
                    }
                })
                ->where('academic_year_id', $this->selectedAcademicYearId);

            if (!empty($studentIds)) {
                $query->whereIn('student_id', $studentIds);
            } elseif ($this->student_id && !in_array('all', $this->student_id)) {
                $query->whereIn('student_id', $this->student_id);
            }

            $grades = $query->get();
            
            // Log the count of grades fetched
            Log::info('Fetched ' . $grades->count() . ' grade records for current page');

            $this->gradesRecords = $grades->map(function ($examGrade) {
                $subject = $examGrade->exam_enrollment->subject ?? null;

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

                $grading = $subject ? $subject->calcGrade($examGrade->grade) : ['color' => null, 'name' => null];
                $gradeName = null;
                $gradeColor = null;

                if (optional($examGrade->exam_enrollment)->grades) {
                    foreach ($examGrade->exam_enrollment->grades as $grade) {
                        if ($grade && $examGrade->grade >= $grade->min_value && $examGrade->grade <= $grade->max_value) {
                            try {
                                $gradeName = optional(optional($grade->grade_settings)->translations)
                                    ->firstWhere('locale', app()->getLocale())->name 
                                    ?? optional($grade->grade_settings)->name;
                                $gradeColor = optional($grade->grade_settings)->color;
                                break;
                            } catch (\Exception $e) {
                                continue;
                            }
                        }
                    }
                }

                return (object)[
                    'exam_grade' => $examGrade,
                    'grade_color' => $gradeColor ?? optional($grading)['color'] ?? null,
                    'grade_name' => $gradeName ?? optional($grading)['name'] ?? null,
                    'student' => $examGrade->student,
                    'exam_date' => optional($examGrade->exam_enrollment)->test_date ?? null,
                    'grade_value' => $examGrade->grade,
                ];
            })
            ->sortBy(function ($record) {
                return optional($record->student)->name;
            });
        } else {
            $this->gradesRecords = [];
        }
    }

    public function getPaginationLinksProperty()
    {
        if (!$this->selectedGroupId) {
            return null;
        }

        return Student::whereHas('student_group', function($query) {
                $query->where('group_id', $this->selectedGroupId)
                      ->where('academic_year_id', $this->selectedAcademicYearId);
            })
            ->when($this->student_id && !in_array('all', $this->student_id), function($query) {
                $query->whereIn('id', $this->student_id);
            })
            ->orderBy('name')
            ->paginate($this->perPage)
            ->links();
    }

    public function updatingPerPage($value)
    {
        $this->resetPage();
        $this->fetchFullRecords();
    }

    public function updatedPage($page)
    {
        $this->fetchFullRecords();
    }

    public function getAttendanceRating($absentDays)
    {
        if ($absentDays >= 0 && $absentDays <= 4) {
            return 'ممتاز';
        } elseif ($absentDays > 4 && $absentDays <= 7) {
            return 'جيد جدا';
        } elseif ($absentDays > 7 && $absentDays <= 12) {
            return 'جيد';
        } else {
            return 'ضعيف';
        }
    }

    public static function getMostFrequentGrade($grades)
    {
        if ($grades->isEmpty()) {
            return '-';
        }
        
        $gradeSettings = GradeSettings::with('translations')->get();
        
        $gradeNameToValue = [];
        foreach ($gradeSettings as $setting) {
            try {
                $translation = optional($setting->translations)->firstWhere('locale', app()->getLocale());
                $name = $translation ? $translation->name : ($setting->name ?? 'N/A');
                $gradeNameToValue[$name] = $setting->value;
            } catch (\Exception $e) {
                continue;
            }
        }
        
        $gradeValues = [];
        
        foreach ($grades as $grade) {
            if (empty($grade->grade_name) || $grade->grade_name === '-' || $grade->grade_name === __('the student did not attend the exam')) {
                $gradeValues[] = 0;
            } elseif (isset($gradeNameToValue[$grade->grade_name])) {
                $gradeValues[] = $gradeNameToValue[$grade->grade_name];
            } else {
                $gradeValues[] = 0;
            }
        }
        
        if (empty($gradeValues)) {
            return '-';
        }
        
        $averageValue = array_sum($gradeValues) / count($gradeValues);
        
        $closestGrade = null;
        $smallestDiff = null;
        
        foreach ($gradeSettings as $setting) {
            $diff = abs($setting->value - $averageValue);
            if ($smallestDiff === null || $diff < $smallestDiff) {
                $smallestDiff = $diff;
                $closestGrade = $setting;
            }
        }
        
        if ($averageValue == 0) {
            $lowestGrade = $gradeSettings->sortBy('value')->first();
            if ($lowestGrade) {
                try {
                    return optional($lowestGrade->translate(app()->getLocale()))->name ?? optional($lowestGrade)->name ?? 'Fail';
                } catch (\Exception $e) {
                    return 'Fail';
                }
            }
            return 'Fail';
        }
        
        if ($closestGrade) {
            try {
                $translation = optional($closestGrade->translations)->firstWhere('locale', app()->getLocale());
                return $translation ? $translation->name : ($closestGrade->name ?? '-');
            } catch (\Exception $e) {
                return '-';
            }
        }
        
        return '-';
    }

    public function monthChanged($month)
    {
        $this->selectedMonth = $month;
        $this->selectedGroupId = null;
        $this->student_id = [];
        $this->fullRecords = [];
        $this->gradesRecords = [];
        $this->studentReports = [];
        $this->filteredStudents = [];
    }


    public function generatePdf()
    {
        $students = Student::whereHas('student_group', function($query) {
                $query->where('group_id', $this->selectedGroupId)
                    ->where('academic_year_id', $this->selectedAcademicYearId);
            })
            ->when($this->student_id && !in_array('all', $this->student_id), function($query) {
                $query->whereIn('id', $this->student_id);
            })
            ->orderBy('name')
            ->get();

        $fullRecords = [];
        $studentReports = [];
        
        foreach ($students as $student) {
            $session = GroupSession::with([
                    'students',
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
                $startDate = Carbon::parse($this->selectedMonth)->startOfMonth();
                $endDate = Carbon::parse($this->selectedMonth)->endOfMonth();
                $session->whereBetween('session_date', [$startDate, $endDate]);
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

            $absentDays = $filteredSessions->filter(function($session) {
                return $session['attendance'] && $session['attendance']->active == 0;
            })->count();
            
            $missingHomework = $filteredSessions->filter(function($session) {
                return $session['daily_follow_up'] && $session['daily_follow_up']->homework_status_id == 2;
            })->count();

            $paymentStatus = 'لم يتم الدفع';
            if ($this->selectedMonth) {
                $transaction = StudentTransactionDetail::where('student_id', $student->id)
                    ->whereHas('transaction', function($query) {
                        $query->where('group_id', $this->selectedGroupId)
                            ->where('academic_year_id', $this->selectedAcademicYearId)
                            ->where('billing_month', $this->selectedMonth);
                    })
                    ->first();

                if ($transaction) {
                    $paymentStatus = $transaction->remain == 0 ? 'تم الدفع' : 'لم يتم الدفع';
                }
            }

            $studentReports[$student->id] = [
                'absentDays' => $absentDays,
                'presentDays' => $filteredSessions->count() - $absentDays,
                'missingHomework' => $this->getAttendanceRating($absentDays),
                'homeworkRating' => $this->getAttendanceRating($absentDays),
                'behaviorRating' => $this->getAttendanceRating($absentDays),
                'paymentStatus' => $paymentStatus
            ];

            $group = Group::with(['study_class'])
                ->find($this->selectedGroupId);

            $fullRecords[$student->id] = [
                'sessions' => $filteredSessions,
                'studentName' => $student->name,
                'studentId' => $student->id,
                'group' => $group,
            ];
        }

        $gradesRecords = [];
        if ($this->selectedGroupId) {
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
                        $startDate = Carbon::parse($this->selectedMonth)->startOfMonth();
                        $endDate = Carbon::parse($this->selectedMonth)->endOfMonth();
                        $query->whereBetween('test_date', [$startDate, $endDate]);
                    }
                })
                ->where('academic_year_id', $this->selectedAcademicYearId);

            if ($this->student_id && !in_array('all', $this->student_id)) {
                $query->whereIn('student_id', $this->student_id);
            }

            $gradesRecords = $query->get()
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
                            if ($grade && $grade->grade_settings && 
                                $examGrade->grade >= $grade->min_value && 
                                $examGrade->grade <= $grade->max_value) {
                                
                                $gradeName = $grade->grade_settings->translations 
                                    ? optional($grade->grade_settings->translations->firstWhere('locale', app()->getLocale()))->name 
                                    : $grade->grade_settings->name;
                                    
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

        $mpdf = new Mpdf([
            'mode' => 'utf-8',
            'format' => 'A4',
            'default_font' => 'dejavusans',
        ]);

        foreach ($fullRecords as $studentId => $record) {
            $firstSession = $record['sessions']->first();
            $student = $firstSession['student'] ?? null;
            $group = $record['group'] ?? null;
            $studyClass = $group->study_class ?? null;
            
            $gradesForStudent = $gradesRecords ? $gradesRecords->where('student.id', $studentId) : collect();
            $mostFrequentGrade = $gradesForStudent ? self::getMostFrequentGrade($gradesForStudent) : '-';

            $html = view('admin.pages.reports.print.monthly-report', [
                'student' => $student,
                'group' => $group,
                'studyClass' => $studyClass,
                'selectedMonth' => $this->selectedMonth,
                'billingMonths' => $this->billingMonths ?? [],
                'gradesRecords' => $gradesForStudent ?? collect(),
                'mostFrequentGrade' => $mostFrequentGrade,
                'studentReports' => $studentReports[$studentId] ?? [],
                'title' => __('Monthly Student Report'),
            ])->render();

            $mpdf->WriteHTML($html);

            if ($studentId !== array_key_last($fullRecords)) {
                $mpdf->AddPage();
            }
        }

        $pdfContent = $mpdf->Output('', 'S');
        $pdfBase64 = base64_encode($pdfContent);
        $fileName = __('Monthly Student Report') . '.pdf';
        $this->dispatch('showPdf', ['pdfData' => $pdfBase64, 'fileName' => $fileName]);
    }

    public function render()
    {
        // Only fetch data when needed
        if ($this->selectedGroupId && ($this->fullRecords === [] || $this->gradesRecords === [])) {
            $this->fetchFullRecords();
        }

        return view('admin.livewire.reports.monthly-student-report', [
            'studentIds' => $this->fullRecords ? array_keys($this->fullRecords) : [],
        ]);
    }
}