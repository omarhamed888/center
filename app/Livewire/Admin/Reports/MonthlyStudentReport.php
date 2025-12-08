<?php

namespace App\Livewire\Admin\Reports;

use Livewire\Component;
use App\Models\Student;
use App\Models\ExamGrades;
use App\Models\Group;
use App\Models\GroupSession;
use App\Models\AcademicYear;
use App\Models\TotalGradeRating;
use Mpdf\Mpdf;
use Carbon\Carbon;
use App\Models\StudentTransactionDetail;
use Livewire\WithPagination;
use App\Models\GradeSettings;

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
    public $maxStudentsForDisplay = 10;
    public $showDebugInfo = false;

    // Pagination properties
    public $allStudentsData = [];
    public $currentPage = 1;
    public $totalStudents = 0;
    public $totalPages = 0;
    public $currentPageStart = 0;
    public $currentPageEnd = 0;

    public function mount()
    {
        // Increase memory limit for this component
        ini_set('memory_limit', '256M');
        
        // Convert to simple array to reduce memory
        $this->academicYears = AcademicYear::where('active', 1)
            ->withTranslation()
            ->whereHas('groups')
            ->get()
            ->map(function($year) {
                return [
                    'id' => $year->id,
                    'name' => $year->name,
                ];
            })
            ->toArray();
    }

    public function selectAcademicYear($id)
    {
        $this->selectedAcademicYearId = $id;
        $this->selectedGroupId = null;
        $this->student_id = null;
        $this->filteredGroups = [];
        $this->filteredStudents = [];
        $this->allStudentsData = [];
        $this->fullRecords = [];
        $this->gradesRecords = [];
        $this->groups = null;
        $this->from_date = null;
        $this->to_date = null;
        $this->selectedMonth = null;
        $this->currentPage = 1; // Reset pagination
        $this->totalStudents = 0;
        $this->totalPages = 0;

        $academicYear = AcademicYear::find($id);
        if ($academicYear) {
            $this->setMonthsBetween($academicYear->start_date, $academicYear->end_date);
        }

        // Convert to simple array to reduce memory
        $this->filteredGroups = Group::withTranslation()
            ->whereHas('group_sessions', function ($q) use ($id) {
                $q->where('academic_year_id', $id);
            })
            ->where('academic_year_id', $id)
            ->get()
            ->map(function($group) {
                return [
                    'id' => $group->id,
                    'name' => $group->name,
                ];
            })
            ->toArray();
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

    public function nextPage()
    {
        if ($this->currentPage < $this->totalPages) {
            $this->currentPage++;
            $this->updatePaginatedData();
        }
    }

    public function previousPage()
    {
        if ($this->currentPage > 1) {
            $this->currentPage--;
            $this->updatePaginatedData();
        }
    }

    private function updatePaginatedData()
    {
        $offset = ($this->currentPage - 1) * $this->perPage;
        $this->fullRecords = array_slice($this->allStudentsData, $offset, $this->perPage, true);

        $this->currentPageStart = $offset + 1;
        $this->currentPageEnd = min($offset + $this->perPage, $this->totalStudents);

        // Update grades for current page students
        $currentStudentIds = array_keys($this->fullRecords);
        $this->fetchGrades($currentStudentIds);
    }

    private function updatePaginationInfo()
    {
        $this->totalStudents = count($this->allStudentsData);
        $this->totalPages = ceil($this->totalStudents / $this->perPage);
        $this->currentPage = max(1, min($this->currentPage, $this->totalPages));

        $this->updatePaginatedData();
    }

    public function selectGroup($id)
    {
        $this->selectedGroupId = $id;
        $this->currentPage = 1; // Reset pagination

        // Convert to simple array to reduce memory
        $this->filteredStudents = Student::whereHas('student_group', function ($query) use ($id) {
            $query->where('group_id', $id);
            $query->where('academic_year_id', $this->selectedAcademicYearId);
        })
        ->get()
        ->map(function($student) {
            return [
                'id' => $student->id,
                'name' => $student->name,
            ];
        })
        ->toArray();

        $this->dispatch('updateSelect2Options', [$this->filteredStudents]);
    }

    public function fetchFullRecords($force = false)
    {
        if (!empty($this->fullRecords) && !$force) {
            return;
        }

        if ($this->selectedGroupId) {
            $group = Group::with(['study_class'])->find($this->selectedGroupId);
            if (!$group) {
                $this->fullRecords = [];
                $this->studentReports = [];
                return;
            }

            $query = Student::whereHas('student_group', function ($query) {
                $query->where('group_id', $this->selectedGroupId)
                    ->where('academic_year_id', $this->selectedAcademicYearId);
            })
                ->orderBy('name');

            if ($this->student_id && !in_array('all', $this->student_id)) {
                $query->whereIn('id', $this->student_id);
            }

            // Get all students for pagination
            $allStudents = $query->get();

            $fullRecords = [];
            $studentReports = [];
            $studentsWithData = [];

            // Process all students and store in allStudentsData
            $allFullRecords = [];
            $allStudentReports = [];

            foreach ($allStudents as $student) {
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

                // Convert sessions to simple arrays to reduce memory usage
                $filteredSessions = $sessions->map(function ($session) use ($student) {
                    $attendance = $session->student_attendance->first();
                    $dailyFollowUp = $session->daily_follow_up->first();
                    
                    return [
                        'session_date' => $session->session_date,
                        'teacher_name' => optional($session->teacher)->name,
                        'subject_name' => optional($session->subject)->name,
                        'student_id' => $student->id,
                        'attendance_active' => $attendance ? $attendance->active : null,
                        'homework_status_id' => $dailyFollowUp ? $dailyFollowUp->homework_status_id : null,
                        'daily_study_id' => $dailyFollowUp ? $dailyFollowUp->daily_study_id : null,
                        'student_behavior_id' => $dailyFollowUp ? $dailyFollowUp->student_behavior_id : null,
                    ];
                });

                // Skip students with no session data if a month is selected
                if ($this->selectedMonth && $filteredSessions->isEmpty()) {
                    continue;
                }

                $absentDays = $filteredSessions->filter(function ($session) {
                    return isset($session['attendance_active']) && $session['attendance_active'] == 0;
                })->count();

                $missingHomework = $filteredSessions->filter(function ($session) {
                    return isset($session['homework_status_id']) && $session['homework_status_id'] == 2;
                })->count();

                $poorDailyStudy = $filteredSessions->filter(function ($session) {
                    return isset($session['daily_study_id']) && $session['daily_study_id'] == 2;
                })->count();

                // حساب القيمة الغالبة للسلوك
                $behaviorValues = $filteredSessions->map(function ($session) {
                    return $session['student_behavior_id'] ?? null;
                })->filter()->toArray();
                
                $mostFrequentBehavior = $this->getMostFrequentBehavior($behaviorValues);

                $paymentStatus = 'لم يتم الدفع';
                if ($this->selectedMonth) {
                    $transaction = StudentTransactionDetail::where('student_id', $student->id)
                        ->whereHas('transaction', function ($query) {
                            $query->where('group_id', $this->selectedGroupId)
                                ->where('academic_year_id', $this->selectedAcademicYearId)
                                ->where('billing_month', $this->selectedMonth);
                        })
                        ->first();

                    if ($transaction) {
                        $paymentStatus = $transaction->remain == 0 ? 'تم الدفع' : 'لم يتم الدفع';
                    }
                }

                $allStudentReports[$student->id] = [
                    'absentDays' => $absentDays,
                    'presentDays' => $filteredSessions->count() - $absentDays,
                    'missingHomework' => $missingHomework,
                    'homeworkRating' => $this->getHomeworkRating($missingHomework),
                    'poorDailyStudy' => $poorDailyStudy,
                    'dailyStudyRating' => $this->getDailyStudyRating($poorDailyStudy),
                    'behaviorRating' => $mostFrequentBehavior,
                    'paymentStatus' => $paymentStatus
                ];

                // Store minimal data - convert to arrays to reduce memory
                $allFullRecords[$student->id] = [
                    'sessions' => $filteredSessions->toArray(), // Convert to array
                    'studentName' => $student->name,
                    'studentId' => $student->id,
                    'studentPhone' => $student->phone,
                    'groupId' => $group->id,
                    'groupName' => $group->name,
                    'studyClassName' => optional($group->study_class)->name,
                ];

                $studentsWithData[] = $student->id;
            }

            // Store all data and setup pagination
            $this->allStudentsData = $allFullRecords;
            $this->studentReports = $allStudentReports;

            // Reset to first page when data changes
            $this->currentPage = 1;
            $this->updatePaginationInfo();

            $this->fetchGrades($studentsWithData);
        } else {
            $this->allStudentsData = [];
            $this->fullRecords = [];
            $this->studentReports = [];
            $this->gradesRecords = [];
            $this->currentPage = 1;
            $this->totalStudents = 0;
            $this->totalPages = 0;
        }
    }

    protected function shouldPaginate()
    {
        return false; // Disabled pagination, using fixed limit instead
    }

    public function fetchGrades($studentIds = [])
    {
        if (!empty($this->gradesRecords)) {
            $existingIds = collect($this->gradesRecords)->pluck('student_id')->unique()->toArray();
            if (empty(array_diff($studentIds, $existingIds))) {
                return;
            }
        }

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

            if (!empty($studentIds)) {
                $query->whereIn('student_id', $studentIds);
            } elseif ($this->student_id && !in_array('all', $this->student_id)) {
                $query->whereIn('student_id', $this->student_id);
            }

            $grades = $query->get();

            // Convert to simple arrays to reduce memory usage
            $this->gradesRecords = $grades->map(function ($examGrade) {
                $subject = $examGrade->exam_enrollment->subject ?? null;

                if ($examGrade->grade === null) {
                    return [
                        'exam_name' => $examGrade->exam_enrollment->name ?? '-',
                        'grade_color' => '#ffffff',
                        'grade_name' => __('the student did not attend the exam'),
                        'student_id' => $examGrade->student_id,
                        'student_name' => $examGrade->student->name ?? '-',
                        'exam_date' => $examGrade->exam_enrollment->test_date ?? null,
                        'grade_value' => 0,
                        'final_grade' => $examGrade->exam_enrollment->final_grade ?? 0,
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

                return [
                    'exam_name' => $examGrade->exam_enrollment->name ?? '-',
                    'grade_color' => $gradeColor ?? optional($grading)['color'] ?? null,
                    'grade_name' => $gradeName ?? optional($grading)['name'] ?? null,
                    'student_id' => $examGrade->student_id,
                    'student_name' => $examGrade->student->name ?? '-',
                    'exam_date' => optional($examGrade->exam_enrollment)->test_date ?? null,
                    'grade_value' => $examGrade->grade,
                    'final_grade' => $examGrade->exam_enrollment->final_grade ?? 0,
                ];
            })
                ->sortBy('student_name')
                ->values()
                ->toArray(); // Convert to array instead of collection
        } else {
            $this->gradesRecords = [];
        }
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

    public function getHomeworkRating($missingHomeworkDays)
    {
        if ($missingHomeworkDays >= 0 && $missingHomeworkDays <= 4) {
            return 'ممتاز';
        } elseif ($missingHomeworkDays > 4 && $missingHomeworkDays <= 7) {
            return 'جيد جدا';
        } elseif ($missingHomeworkDays > 7 && $missingHomeworkDays <= 12) {
            return 'متوسط';
        } else {
            return 'ضعيف';
        }
    }

    public function getDailyStudyRating($poorDailyStudyDays)
    {
        if ($poorDailyStudyDays >= 0 && $poorDailyStudyDays <= 4) {
            return 'ممتاز';
        } elseif ($poorDailyStudyDays > 4 && $poorDailyStudyDays <= 7) {
            return 'جيد جدا';
        } elseif ($poorDailyStudyDays > 7 && $poorDailyStudyDays <= 12) {
            return 'متوسط';
        } else {
            return 'ضعيف';
        }
    }

    public function getMostFrequentBehavior($behaviorValues)
    {
        if (empty($behaviorValues)) {
            return '-';
        }

        // حساب تكرار كل قيمة
        $valueCounts = array_count_values($behaviorValues);
        
        // الحصول على القيمة الأكثر تكراراً
        arsort($valueCounts);
        $mostFrequent = array_key_first($valueCounts);

        // تحويل الرقم إلى النص المقابل
        switch ($mostFrequent) {
            case 1:
                return 'ممتاز';
            case 2:
                return 'جيد';
            case 3:
                return 'يحتاج إلى تقويم';
            default:
                return '-';
        }
    }

    public static function getMostFrequentGrade($grades)
    {
        // Handle both array and collection
        $gradesCollection = is_array($grades) ? collect($grades) : $grades;
        
        if ($gradesCollection->isEmpty()) {
            return '-';
        }

        $totalGradeValue = $gradesCollection->sum('grade_value');

        $totalPossibleGrade = $gradesCollection->sum('final_grade');

        if ($totalPossibleGrade <= 0) {
            return '-';
        }

        $gradeSetting = TotalGradeRating::with('grade_settings')
            ->whereHas('total_grades', function ($query) use ($totalPossibleGrade) {
                $query->where('final_grade', $totalPossibleGrade);
            })
            ->where('min_value', '<=', $totalGradeValue)
            ->where('max_value', '>=', $totalGradeValue)
            ->first();

        if ($gradeSetting && $gradeSetting->grade_settings) {
            try {
                $translation = optional($gradeSetting->grade_settings->translations)
                    ->firstWhere('locale', app()->getLocale());
                return $translation ? $translation->name : ($gradeSetting->grade_settings->name ?? '-');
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
        $this->allStudentsData = [];
        $this->fullRecords = [];
        $this->gradesRecords = [];
        $this->studentReports = [];
        $this->filteredStudents = [];
        $this->currentPage = 1; // Reset pagination
        $this->totalStudents = 0;
        $this->totalPages = 0;
    }

    public function debugPrintData()
    {
        $debugInfo = [
            'selectedGroupId' => $this->selectedGroupId,
            'selectedAcademicYearId' => $this->selectedAcademicYearId,
            'selectedMonth' => $this->selectedMonth,
            'fullRecords' => count($this->fullRecords ?? []),
            'studentReports' => count($this->studentReports ?? []),
            'gradesRecords' => count($this->gradesRecords ?? []),
            'student_id' => $this->student_id,
            'billingMonths' => count($this->billingMonths ?? [])
        ];

        \Log::info('Debug Print Data', $debugInfo);

        // Create a readable message for the user
        $message = "معلومات التشخيص:\n";
        $message .= "معرف المجموعة: " . ($this->selectedGroupId ?? 'غير محدد') . "\n";
        $message .= "معرف السنة: " . ($this->selectedAcademicYearId ?? 'غير محدد') . "\n";
        $message .= "الشهر: " . ($this->selectedMonth ?? 'غير محدد') . "\n";
        $message .= "عدد سجلات الطلاب: " . count($this->fullRecords ?? []) . "\n";
        $message .= "عدد تقارير الطلاب: " . count($this->studentReports ?? []) . "\n";
        $message .= "عدد سجلات الدرجات: " . count($this->gradesRecords ?? []);

                // Toggle debug info display
        $this->showDebugInfo = !$this->showDebugInfo;

        // Show success message with details
        $this->dispatch('alert', [
            'type' => 'success',
            'message' => 'تم عرض معلومات التشخيص! ' . ($this->showDebugInfo ? 'مفتوح' : 'مغلق')
        ]);

        // Also dispatch to console
        $this->dispatch('console-log', ['data' => $debugInfo]);
    }

    public function generatePdf()
    {
        // Log function execution for tracking purposes
        \Log::info('MonthlyStudentReport::generatePdf() executed', [
            'timestamp' => now()->toDateTimeString(),
            'selectedGroupId' => $this->selectedGroupId,
            'selectedAcademicYearId' => $this->selectedAcademicYearId,
            'selectedMonth' => $this->selectedMonth,
            'studentCount' => count($this->student_id ?? []),
            'hasFullRecords' => !empty($this->allStudentsData),
            'fullRecordsCount' => count($this->allStudentsData ?? []),
            'studentReportsCount' => count($this->studentReports ?? []),
            'gradesRecordsCount' => count($this->gradesRecords ?? []),
            'ip_address' => request()->ip(),
            'user_agent' => request()->userAgent(),
        ]);

        // Set time limit and memory limit for large datasets
        set_time_limit(120); // 2 minutes should be enough
        ini_set('memory_limit', '512M'); // Increase memory limit temporarily

        // Validate required data
        if (!$this->selectedGroupId || !$this->selectedAcademicYearId) {
            \Log::warning('MonthlyStudentReport::generatePdf() - Missing required data', [
                'selectedGroupId' => $this->selectedGroupId,
                'selectedAcademicYearId' => $this->selectedAcademicYearId,
            ]);
            $this->dispatch('alert', ['type' => 'error', 'message' => __('Please select group and academic year first.')]);
            return;
        }

                try {
            // Dispatch loading notification
            $this->dispatch('alert', ['type' => 'info', 'message' => __('Generating PDF... Please wait.')]);

            // Force fetch records if empty
            if (empty($this->allStudentsData)) {
                \Log::info('MonthlyStudentReport::generatePdf() - Force fetching records');
                $this->fetchFullRecords(true);
                $this->fetchGrades();
            }

            // Ensure student_id is set to 'all' if empty
            if (empty($this->student_id) || !is_array($this->student_id)) {
                $this->student_id = ['all'];
                \Log::info('MonthlyStudentReport::generatePdf() - Set student_id to all');
            }

            // Check again after fetching
            if (empty($this->allStudentsData)) {
                \Log::warning('MonthlyStudentReport::generatePdf() - No data available after fetch', [
                    'selectedGroupId' => $this->selectedGroupId,
                    'selectedAcademicYearId' => $this->selectedAcademicYearId,
                ]);
                $this->dispatch('alert', ['type' => 'warning', 'message' => __('No data available. Please select group and month first.')]);
                return;
            }

            // Get all students from allStudentsData instead of just current page
            $studentIds = array_keys($this->allStudentsData);
            $students = Student::whereIn('id', $studentIds)->orderBy('name')->get();

            // Use all students data for PDF generation
            $fullRecords = $this->allStudentsData;
            $studentReports = $this->studentReports;

            // Fetch grades for all students
            $this->fetchGrades($studentIds);
            $gradesRecords = $this->gradesRecords;

            $mpdf = new Mpdf([
                'mode' => 'utf-8',
                'format' => 'A4',
                'default_font' => 'dejavusans',
                'tempDir' => storage_path('tmp'),
                'margin_left' => 5,
                'margin_right' => 5,
                'margin_top' => 5,
                'margin_bottom' => 5,
                'curlAllowUnsafeSslRequests' => true,
                'allow_charset_conversion' => false,
            ]);

            \Log::info('MonthlyStudentReport::generatePdf() - Starting PDF generation', [
                'studentCount' => count($fullRecords),
                'allStudentsCount' => count($this->allStudentsData),
                'mpdfCreated' => isset($mpdf)
            ]);

            // Set background image as watermark
            $backgroundPath = public_path('assets/LastBackground.png');
            if (file_exists($backgroundPath)) {
                try {
                    // Try using watermark first
                    $mpdf->SetWatermarkImage($backgroundPath, 0.8, 'F');
                    $mpdf->showWatermarkImage = true;
                    \Log::info('Background watermark set successfully');
                } catch (\Exception $e) {
                    \Log::warning('Failed to set background watermark: ' . $e->getMessage());
                    // Fallback to CSS method
                    try {
                        $mpdf->SetDefaultBodyCSS('background', "url('" . $backgroundPath . "') no-repeat center center");
                        $mpdf->SetDefaultBodyCSS('background-size', 'cover');
                        \Log::info('Background CSS set as fallback');
                    } catch (\Exception $e2) {
                        \Log::warning('Failed to set background CSS: ' . $e2->getMessage());
                    }
                }
            }

            foreach ($fullRecords as $studentId => $record) {
                // Get student from database instead of from record
                $student = Student::find($studentId);
                
                if (!$student) {
                    \Log::warning('No student found for record', ['studentId' => $studentId]);
                    continue;
                }

                // Create minimal group object for the view
                $groupData = (object) [
                    'id' => $record['groupId'] ?? null,
                    'name' => $record['groupName'] ?? '-',
                ];
                
                $studyClassData = (object) [
                    'name' => $record['studyClassName'] ?? '-',
                ];

                // Filter grades for this student - gradesRecords is now an array
                $gradesForStudent = collect($gradesRecords)->where('student_id', $studentId)->values()->toArray();
                $mostFrequentGrade = self::getMostFrequentGrade($gradesForStudent);

                // Get month name for display
                $monthName = $this->selectedMonth && isset($this->billingMonths[$this->selectedMonth])
                    ? $this->billingMonths[$this->selectedMonth]
                    : 'الشهر';

                try {
                    \Log::info('MonthlyStudentReport::generatePdf() - Processing student', [
                        'studentId' => $studentId,
                        'studentName' => $student->name ?? 'Unknown'
                    ]);

                    $html = view('admin.pages.reports.print.monthly-report', [
                        'student' => $student,
                        'group' => $groupData,
                        'studyClass' => $studyClassData,
                        'selectedMonth' => $this->selectedMonth,
                        'billingMonths' => $this->billingMonths ?? [],
                        'monthName' => $monthName,
                        'gradesRecords' => $gradesForStudent,
                        'mostFrequentGrade' => $mostFrequentGrade,
                        'studentReports' => $studentReports[$studentId] ?? [],
                        'title' => __('Monthly Student Report'),
                    ])->render();

                                                                                $mpdf->WriteHTML($html);
                } catch (\Exception $viewError) {
                    \Log::error('Error rendering view for student', [
                        'studentId' => $studentId,
                        'error' => $viewError->getMessage()
                    ]);
                    throw $viewError;
                }
            }

            \Log::info('MonthlyStudentReport::generatePdf() - Generating final PDF output');

            $pdfContent = $mpdf->Output('', 'S');
            $pdfBase64 = base64_encode($pdfContent);

            \Log::info('MonthlyStudentReport::generatePdf() - PDF generated successfully', [
                'pdfSize' => strlen($pdfContent),
                'base64Size' => strlen($pdfBase64)
            ]);
            $fileName = __('Monthly Student Report') . '.pdf';

            // Log successful PDF generation
            \Log::info('MonthlyStudentReport::generatePdf() - PDF generated successfully', [
                'selectedGroupId' => $this->selectedGroupId,
                'selectedMonth' => $this->selectedMonth,
                'studentCount' => count($studentIds),
                'pdfSize' => strlen($pdfContent) . ' bytes',
                'fileName' => $fileName,
            ]);

            $this->dispatch('showPdf', ['pdfData' => $pdfBase64, 'fileName' => $fileName]);

        } catch (\Exception $e) {
            // Log the error for debugging
            \Log::error('PDF Generation Error: ' . $e->getMessage(), [
                'file' => $e->getFile(),
                'line' => $e->getLine(),
                'trace' => $e->getTraceAsString(),
                'selectedGroupId' => $this->selectedGroupId,
                'selectedMonth' => $this->selectedMonth,
                'studentCount' => isset($students) ? $students->count() : 0
            ]);

            // Show specific error message based on error type
            $errorMessage = __('Error generating PDF. Please try again.');
            if (strpos($e->getMessage(), 'memory') !== false) {
                $errorMessage = __('Memory limit exceeded. Please try with fewer students.');
            } elseif (strpos($e->getMessage(), 'timeout') !== false) {
                $errorMessage = __('Request timeout. Please try again.');
            } elseif (strpos($e->getMessage(), 'image') !== false || strpos($e->getMessage(), 'background') !== false) {
                $errorMessage = __('Image loading error. PDF generated without background.');
            }

            $this->dispatch('alert', ['type' => 'error', 'message' => $errorMessage]);
        }
    }

    public function generateCertificate()
    {
        try {
            if (empty($this->allStudentsData)) {
                $this->fetchFullRecords(true);
                $this->fetchGrades();
            }

            $studentIds = array_keys($this->allStudentsData);
            $fullRecords = $this->allStudentsData;

            $this->fetchGrades($studentIds);
            $gradesRecords = $this->gradesRecords;

            $excellentStudents = [];
            foreach ($fullRecords as $studentId => $record) {
                // gradesRecords is now an array
                $gradesForStudent = collect($gradesRecords)->where('student_id', $studentId)->values()->toArray();
                $mostFrequentGrade = self::getMostFrequentGrade($gradesForStudent);

                if ($mostFrequentGrade === 'ممتاز') {
                    $excellentStudents[$studentId] = $record;
                }
            }

            $mpdf = new Mpdf([
                'mode' => 'utf-8',
                'format' => [297, 210],
                'default_font' => 'dejavusans',
                'default_font_size' => 12,
                'tempDir' => storage_path('tmp'),
                'margin_left' => 0,
                'margin_right' => 0,
                'margin_top' => 0,
                'margin_bottom' => 0,
                'curlAllowUnsafeSslRequests' => true,
                'allow_charset_conversion' => false,
                'ignore_invalid_utf8' => true,
                'debug' => false,
                'autoScriptToLang' => true,
                'autoLangToFont' => true,
                'useSubstitutions' => true,
            ]);

            foreach ($excellentStudents as $studentId => $record) {
                // Get student from database
                $student = Student::find($studentId);
                
                if (!$student) {
                    continue;
                }

                $monthName = $this->selectedMonth && isset($this->billingMonths[$this->selectedMonth])
                    ? $this->billingMonths[$this->selectedMonth]
                    : 'الشهر المحدد';

                try {
                    $html = view('admin.pages.reports.print.certificate', [
                        'student' => $student,
                        'monthName' => $monthName,
                    ])->render();

                    $html = "\xEF\xBB\xBF" . $html;

                    $mpdf->WriteHTML($html);
                    $mpdf->AddPage();

                } catch (\Exception $viewError) {
                    throw $viewError;
                }
            }
            $pdfContent = $mpdf->Output('', 'S');
            $pdfBase64 = base64_encode($pdfContent);

            $fileName = __('شهادة تقدير - مجموعات التفوق') . '.pdf';

            $this->dispatch('showPdf', ['pdfData' => $pdfBase64, 'fileName' => $fileName]);

        } catch (\Exception $e) {
            //dd($e);
            toastr()->error(__('Something went wrong.'));
        }
    }

    public function dehydrate()
    {
        // Clear large data before serialization to reduce memory usage
        // Only keep essential data for the current page
        if (!empty($this->allStudentsData) && count($this->allStudentsData) > $this->perPage) {
            // Keep only current page data in fullRecords
            // allStudentsData and gradesRecords will be kept as they're needed for pagination
        }
    }

    public function render()
    {
        if ($this->selectedGroupId) {
            $this->fetchFullRecords();
        }

        return view('admin.livewire.reports.monthly-student-report', [
            'studentIds' => $this->fullRecords ? array_keys($this->fullRecords) : [],
        ]);
    }
}
