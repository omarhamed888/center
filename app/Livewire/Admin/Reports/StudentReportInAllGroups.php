<?php

namespace App\Livewire\Admin\Reports;

use Livewire\Component;
use App\Models\Student;
use App\Models\ExamGrades;
use App\Models\Group;
use App\Models\GroupSession;
use App\Models\StudentTransactionDetail;
use Mpdf\Mpdf;

class StudentReportInAllGroups extends Component
{
    public $groups, $academicYears = [];
    public $from_date, $to_date;
    public $selectedAcademicYearId;
    public $selectedGroupId;
    public $selectedSessionId;
    public $filteredGroups = [];
    public $students = [];
    public $student_id = [];
    public $fullRecords = [];
    public $followUpRecords = [];
    public $gradesRecords = [];
    public $paymentRecords = [];
    public $studentName;
    public $fromDate;
    public $toDate;

    public function mount()
    {
        $this->students = Student::where('active', 1)->get();
        $this->dispatch('updateSelect2Options', $this->students);
    }

    public function fetchFullRecords()
    {
        if ($this->from_date && $this->to_date && $this->to_date < $this->from_date) {
            toastr()->error(__('The "To Date" must be a day after the "From Date".'));
            $this->student_id = [];
            $this->from_date = $this->to_date = null;
            $this->fullRecords = [];
            $this->gradesRecords = [];
            $this->paymentRecords = [];
            $this->dispatch('updateSelect2Options', $this->students);
            return;
        }

        if ($this->student_id && $this->from_date && $this->to_date) {
            $this->fullRecords = [];

            $studentIds = in_array('all', $this->student_id) ? $this->students->pluck('id')->toArray() : $this->student_id;

            foreach ($studentIds as $studentId) {
                $student = Student::find($studentId);
                if (!$student) continue;

                $this->studentName = $student->name;
                $this->studentId = $student->id;

                $this->fromDate = $this->from_date;
                $this->toDate = $this->to_date;

                $groups = Group::whereHas('students', function ($query) use ($studentId) {
                    $query->where('student_id', $studentId);
                })->get();

                foreach ($groups as $group) {
                    $query = GroupSession::with([
                            'students' => function ($q) use ($studentId) {
                                $q->where('student_id', $studentId);
                            },
                            'student_attendance' => function ($q) use ($studentId) {
                                $q->where('student_id', $studentId);
                            },
                            'daily_follow_up' => function ($q) use ($studentId) {
                                $q->where('student_id', $studentId);
                            },
                            'teacher',
                            'subject'
                        ])
                        ->where('group_id', $group->id);

                    if ($this->from_date) {
                        $query->whereDate('session_date', '>=', $this->from_date);
                    }

                    if ($this->to_date) {
                        $query->whereDate('session_date', '<=', $this->to_date);
                    }

                    $sessions = $query->get();

                    $filteredSessions = $sessions->map(function ($session) use ($student) {
                        $attendance = $session->student_attendance->first();
                        return [
                            'session_date' => $session->session_date,
                            'teacher' => $session->teacher,
                            'subject' => $session->subject,
                            'student' => $student,
                            'attendance' => $attendance,
                            'daily_follow_up' => $session->daily_follow_up->first(),
                        ];
                    });

                    $absenceCount = $filteredSessions->filter(function ($session) {
                        return $session['attendance'] && $session['attendance']->active == 0;
                    })->count();

                    $attendanceCount = $filteredSessions->filter(function ($session) {
                        return $session['attendance'] && $session['attendance']->active == 1;
                    })->count();

                    $this->fullRecords[$studentId][$group->id] = [
                        'group' => $group,
                        'sessions' => $filteredSessions,
                        'absence_count' => $absenceCount,
                        'attendance_count' => $attendanceCount,
                        'studentName' => $student->name,
                        'fromDate' => $this->fromDate,
                        'toDate' => $this->toDate,
                        'studentId' => $studentId,
                    ];
                }
            }
        } else {
            $this->fullRecords = [];
            $this->studentName = null;
            $this->fromDate = null;
            $this->toDate = null;
        }
    }

    public function fetchGrades()
    {
        if ($this->student_id && $this->from_date && $this->to_date) {
            $this->gradesRecords = [];

            $studentIds = in_array('all', $this->student_id) ? $this->students->pluck('id')->toArray() : $this->student_id;

            foreach ($studentIds as $studentId) {
                $groups = Group::whereHas('students', function ($query) use ($studentId) {
                    $query->where('student_id', $studentId);
                })->get();

                foreach ($groups as $group) {
                    $query = ExamGrades::with([
                            'exam_enrollment', 
                            'exam_enrollment.group', 
                            'exam_enrollment.subject.grades.translations',
                            'exam_enrollment.grades.grade_settings'
                        ])
                        ->whereHas('exam_enrollment', function ($query) use ($group) {
                            $query->where('group_id', $group->id);
                        })
                        ->where('student_id', $studentId)
                        ->whereHas('exam_enrollment', function ($query) {
                            $query->whereDate('test_date', '>=', $this->from_date)
                                ->whereDate('test_date', '<=', $this->to_date);
                        });

                    $grades = $query->get()->map(function ($examGrade) {
                        $subject = $examGrade->exam_enrollment->subject;
                        $teacher = $examGrade->exam_enrollment->teacher;

                        $gradeValue = $examGrade->grade ?? 0;

                        if ($examGrade->grade === null) {
                            return (object)[
                                'exam_grade' => $examGrade,
                                'grade_value' => 0,
                                'final_grade' => $examGrade->exam_enrollment->final_grade ?? 0,
                                'grade_color' => '#ffffff',
                                'grade_name' => __('the student did not attend the exam'),
                                'subject_name' => $subject->name,
                                'teacher_name' => $teacher->name,
                                'student' => $examGrade->student,
                                'exam_date' => $examGrade->exam_enrollment->test_date ?? null,
                            ];
                        }

                        $grading = $subject->calcGrade($gradeValue);
                        $gradeName = null;
                        $gradeColor = null;

                        if ($examGrade->exam_enrollment->grades) {
                            foreach ($examGrade->exam_enrollment->grades as $grade) {
                                if ($gradeValue >= $grade->min_value && $gradeValue <= $grade->max_value) {
                                    $gradeName = $grade->grade_settings->translations->first()?->name;
                                    $gradeColor = $grade->grade_settings->color;
                                    break;
                                }
                            }
                        }

                        return (object)[
                            'exam_grade' => $examGrade,
                            'grade_value' => $gradeValue, 
                            'final_grade' => $examGrade->exam_enrollment->final_grade ?? 0,
                            'grade_color' => $gradeColor ?? $grading['color'] ?? null,
                            'grade_name' => $gradeName ?? $grading['name'] ?? null,
                            'subject_name' => $subject->name,
                            'teacher_name' => $teacher->name,
                            'student' => $examGrade->student,
                            'exam_date' => $examGrade->exam_enrollment->test_date ?? null,
                        ];
                    });

                    $this->gradesRecords[$studentId][$group->id] = [
                        'group' => $group,
                        'grades' => $grades,
                    ];
                }
            }
        } else {
            $this->gradesRecords = [];
        }
    }

    public function fetchPaymentRecords()
    {
        if ($this->student_id && $this->from_date && $this->to_date) {
            $studentIds = in_array('all', $this->student_id) ? $this->students->pluck('id')->toArray() : $this->student_id;

            $this->paymentRecords = [];

            foreach ($studentIds as $studentId) {
                $query = StudentTransactionDetail::with(['student', 'payment_status'])
                    ->where('student_id', $studentId)
                    ->whereBetween('payment_date', [$this->from_date . ' 00:00:00', $this->to_date . ' 23:59:59']);

                $this->paymentRecords[$studentId] = $query->get();
            }
        } else {
            $this->paymentRecords = [];
        }
    }

    public function updatedFromDate()
    {
        $this->fetchFullRecords();
        $this->fetchGrades();
        $this->fetchPaymentRecords();
    }

    public function updatedToDate()
    {
        $this->fetchFullRecords();
        $this->fetchGrades();
        $this->fetchPaymentRecords();
    }

    public function generatePdf()
    {
        $this->fetchFullRecords();
        $this->fetchGrades();
        $this->fetchPaymentRecords();

        $groupedData = [];
        foreach ($this->fullRecords as $studentId => $studentData) {
            $groupedData[$studentId] = $studentData;
        }

        $mpdf = new Mpdf([
            'mode' => 'utf-8',
            'format' => 'A4',
            'default_font' => 'dejavusans'
        ]);

        foreach ($groupedData as $studentId => $studentData) {
            $gradesRecords = $this->gradesRecords[$studentId];
            $paymentRecords = $this->paymentRecords[$studentId];

            $html = view('admin.pages.reports.print.student-report-in-all-groups', [
                'data' => [
                    'fullRecords' => $studentData,
                    'gradesRecords' => $gradesRecords,
                    'paymentRecords' => $paymentRecords,
                ],
                'title' => __('Student Report In All Groups'),
                'username' => auth()->user()->name,
            ])->render();

            $mpdf->WriteHTML($html);

            if ($studentId !== array_key_last($groupedData)) {
                $mpdf->AddPage();
            }
        }

        $pdfContent = $mpdf->Output('', 'S');
        $pdfBase64 = base64_encode($pdfContent);
        $fileName = __('Student Report In All Groups') . '.pdf';
        $this->dispatch('showPdf', ['pdfData' => $pdfBase64, 'fileName' => $fileName]);
    }

    public function render()
    {
        return view('admin.livewire.reports.student-report-in-all-groups');
    }
}