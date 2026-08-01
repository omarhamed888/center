<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Illuminate\Http\RedirectResponse;
use Illuminate\Routing\Controllers\HasMiddleware;
use Illuminate\Routing\Controllers\Middleware;
use Illuminate\View\View;
use App\Models\Student;
use App\Models\Classroom;
use App\Models\Teacher;
use App\Models\StudyClass;
use App\Models\Group;
use App\Models\GroupSchedule;
use App\Models\StudentAttendance;
use App\Models\DailyFollowUp;
use App\Models\ExamGrades;
use App\Models\GroupSession;
use Carbon\Carbon;
use Mpdf\Mpdf;
use DataTables;

class ReportsController extends Controller implements HasMiddleware
{
    public static function middleware(): array
    {
        return [
            new Middleware('permission:View Expenses Report', only: ['CenterExpenses']),
            new Middleware('permission:View Student Payment Report', only: ['studentsPayments']),
            new Middleware('permission:View Teacher Payment Report', only: ['teachersPayments']),
            new Middleware('permission:View Student Attendance Report', only: ['AttendanceAbsence', 'exportAttendancePdf']),
            new Middleware('permission:View Student Daily Follow Up Report', only: ['dailyFollowUp', 'exportDailyFollowUpPdf']),
            new Middleware('permission:View Students Without Groups Report', only: ['studentsWithoutGroups']),
            new Middleware('permission:View Students With Groups Report', only: ['studentsWithGroups']),
            new Middleware('permission:View Students Grades Report', only: ['studentsGrades']),
            new Middleware('permission:View Students Report', only: ['studentsReport']),
            new Middleware('permission:View Teachers Report', only: ['teachersReport']),
            new Middleware('permission:View Schedules Report', only: ['schedules']),
            new Middleware('permission:View Statistics Report', only: ['statistics']),
            new Middleware('permission:View Track Financials Report', only: ['trackFinancials']),
            new Middleware('permission:View Full Report', only: ['detailesStudentReport', 'exportFullStudentReportPdf']),
            new Middleware('permission:View Monthly Student Report', only: ['monthlyStudentReport']),
        ];
    }

    /**
     * Display a listing of the resource.
     */
    public function studentsWithoutGroups(Request $request)
    {
        $academic_year_id = getCurrentAcademicYear();
        if ($request->ajax()) {
            $studentsWithoutGroup = Student::where('active', 1)
                ->whereNotIn('id', function ($q) use ($academic_year_id) {
                    return $q->select('student_groups.student_id')
                        ->from('groups')
                        ->join('student_groups', 'groups.id', '=', 'student_groups.group_id')
                        ->whereColumn('student_groups.academic_year_id', 'groups.academic_year_id')
                        ->where('student_groups.academic_year_id', $academic_year_id)
                        ->pluck('student_groups.student_id')
                        ->toArray();
                })->get();
            return DataTables::of($studentsWithoutGroup)
                ->make(true);
        }

        return view('admin.pages.reports.students-without-groups');
    }

    public function studentsWithGroups(Request $request)
    {
        $academic_year_id = getCurrentAcademicYear();
        if ($request->ajax()) {
            $studentsWithGroup = Student::whereHas('student_group', function ($q) use ($academic_year_id) {
                    $q->join('groups', 'groups.id', '=', 'student_groups.group_id');
                    $q->whereColumn('student_groups.academic_year_id', 'groups.academic_year_id');
                    $q->where('student_groups.academic_year_id', $academic_year_id);
                })->get();

            return DataTables::of($studentsWithGroup)
                ->addColumn('group_name', function ($student) {
                    $groups = $student->student_group->map(function ($studentGroup) {
                        return $studentGroup->group->name;
                    })->toArray();
                    return implode(', ', $groups);
                })
                ->make(true);
        }

        return view('admin.pages.reports.students-with-groups');
    }

    public function studentsReport(Request $request)
    {
        if ($request->ajax()) {
            $students = Student::where('active', 1)->get();
            return DataTables::of($students)
                ->addIndexColumn()
                ->make(true);
        }
        return view('admin.pages.reports.students');
    }

    public function teachersReport(Request $request)
    {
        if ($request->ajax()) {
            $teachers = Teacher::where('active', 1)->get();
            return DataTables::of($teachers)
                ->make(true);
        }
        return view('admin.pages.reports.teachers');
    }

    public function statistics()
    {
        $academic_year_id = getCurrentAcademicYear();
        $generalCounts = [
            ['category' => __('Students'), 'count' => Student::where('active', 1)->count()],
            ['category' => __('Teachers'), 'count' => Teacher::where('active', 1)->count()],
            ['category' => __('Classrooms'), 'count' => Classroom::count()],
        ];

        $studentsWithoutGroups = Student::where('active', 1)
                ->whereNotIn('id', function ($q) use ($academic_year_id) {
                    return $q->select('student_groups.student_id')
                        ->from('groups')
                        ->join('student_groups', 'groups.id', '=', 'student_groups.group_id')
                        ->whereColumn('student_groups.academic_year_id', 'groups.academic_year_id')
                        ->where('student_groups.academic_year_id', $academic_year_id)
                        ->pluck('student_groups.student_id')
                        ->toArray();
                })->count();
        //Student::doesntHave('student_group')->where('active', 1)->count();

        $studyClassCounts = StudyClass::with(['groups.student_group'])
            ->whereHas('groups', function ($q) use ($academic_year_id) {
                $q->where('groups.academic_year_id', $academic_year_id);
            })
            ->withTranslation()
            ->get()
            ->map(function ($studyClass) {
                $studentCount = $studyClass->groups->sum(function ($group) {
                    return $group->student_group->count();
                });

                return [
                    'category' => $studyClass->name,
                    'count' => $studentCount,
                ];
            });

        $totalGroupStudents = Group::with('student_group')
            ->where('academic_year_id', $academic_year_id)
            ->whereHas('student_group', function ($q) use ($academic_year_id) {
                $q->where('student_groups.academic_year_id', $academic_year_id);
            })
            ->get()->sum(function ($group) {
            return $group->student_group->count();
        });

        $groupCounts = Group::with(['translations', 'student_group'])
            ->get()
            ->map(function ($group) {
                return [
                    'category' => $group->name,
                    'count' => $group->student_group->count(),
                ];
            });

        $data = array_merge(
            $generalCounts,
            [
                ['category' => __('Students With Groups'), 'count' => $totalGroupStudents],
                ['category' => __('Students Without Groups'), 'count' => $studentsWithoutGroups],
            ],
            $studyClassCounts->toArray(),
            $groupCounts->toArray()
        );

        if (request()->ajax()) {
            return response()->json(['data' => $data]);
        }

        return view('admin.pages.reports.statistics', compact('data'));
    }

    public function schedules()
    {
        return view('admin.pages.reports.schedules');
    }

    public function studentsGrades(): View
    {
        return view('admin.pages.reports.students-grades');
    }

    public function dailyFollowUp(): View
    {
        return view('admin.pages.reports.daily-follow-up');
    }

    public function exportDailyFollowUpPdf(Request $request)
    {
        ini_set('memory_limit', '512M');

        if (function_exists('set_time_limit')) {
            set_time_limit(300);
        }

        $query = DailyFollowUp::with([
            'homeworkStatus' => fn ($query) => $query->withTrashed(),
            'studentBehavior' => fn ($query) => $query->withTrashed(),
            'dailyStudy' => fn ($query) => $query->withTrashed(),
            'groupSession.teacher' => fn ($query) => $query->withTrashed(),
            'groupSession.subject' => fn ($query) => $query->withTrashed(),
            'student' => fn ($query) => $query->withTrashed(),
        ])->whereHas('groupSession')
            ->whereHas('student', fn ($query) => $query->withTrashed());

        $query->when($request->integer('academic_year_id'), function ($query, $academicYearId) {
            $query->where('academic_year_id', $academicYearId);
        });

        $query->when($request->integer('group_id'), function ($query, $groupId) {
            $query->whereHas('groupSession', fn ($session) => $session->where('group_id', $groupId));
        });

        if ($request->filled('month')) {
            $month = Carbon::parse($request->string('month')->toString());
            $query->whereHas('groupSession', function ($session) use ($month) {
                $session->whereYear('session_date', $month->year)
                    ->whereMonth('session_date', $month->month);
            });
        }

        if ($request->filled('student_ids')) {
            $studentIds = collect(explode(',', $request->string('student_ids')->toString()))
                ->filter(fn ($id) => ctype_digit($id))
                ->map(fn ($id) => (int) $id);

            $query->whereIn('student_id', $studentIds);
        }

        $groupedData = $query->get()->groupBy('student_id')->map(function ($studentRecords) {
            $student = $studentRecords->first()->student;

            return [
                'student' => [
                    'id' => $student?->id ?? '-',
                    'name' => $student?->name ?? __('N/A'),
                ],
                'records' => $studentRecords->map(function ($record) {
                    return [
                        'group_session' => [
                            'session_date' => $record->groupSession->session_date,
                            'teacher' => $record->groupSession->teacher?->name ?? __('N/A'),
                            'subject' => $record->groupSession->subject?->name ?? __('N/A'),
                        ],
                        'homework_status' => [
                            'name' => $record->homeworkStatus?->name ?? '-',
                            'color' => $record->homeworkStatus?->color ?? '#ffffff',
                        ],
                        'student_behavior' => [
                            'name' => $record->studentBehavior?->name ?? '-',
                            'color' => $record->studentBehavior?->color ?? '#ffffff',
                        ],
                        'daily_study' => [
                            'name' => $record->dailyStudy?->name ?? '-',
                            'color' => $record->dailyStudy?->color ?? '#ffffff',
                        ],
                    ];
                })->sortBy('group_session.session_date')->values(),
            ];
        })->sortBy('student.name')->values();

        abort_if($groupedData->isEmpty(), 404);

        $mpdf = new Mpdf([
            'mode' => 'utf-8',
            'format' => 'A4',
            'default_font' => 'dejavusans',
            'tempDir' => storage_path('tmp'),
            'simpleTables' => true,
            'packTableData' => true,
        ]);

        $pageIndex = 0;

        foreach ($groupedData as $studentData) {
            foreach ($studentData['records']->chunk(100) as $records) {
                if ($pageIndex > 0) {
                    $mpdf->AddPage();
                }

                $mpdf->WriteHTML(view('admin.pages.reports.print.daily-follow-up', [
                    'student' => (object) $studentData['student'],
                    'records' => $records,
                    'selectedMonth' => $request->string('month')->toString(),
                    'billingMonths' => [],
                    'title' => __('Daily Follow-Up Report'),
                    'username' => auth()->user()->name,
                ])->render());

                $pageIndex++;
            }
        }

        return response($mpdf->Output('', 'S'), 200, [
            'Content-Type' => 'application/pdf',
            'Content-Disposition' => 'inline; filename="daily-follow-up-report.pdf"',
        ]);
    }

    public function AttendanceAbsence(): View
    {
        return view('admin.pages.reports.attendance-absence');
    }

    public function exportAttendancePdf(Request $request)
    {
        ini_set('memory_limit', '512M');

        if (function_exists('set_time_limit')) {
            set_time_limit(300);
        }

        $query = StudentAttendance::with(['session.teacher', 'session.subject', 'student'])
            ->select('student_attendances.*')
            ->whereHas('session')
            ->whereHas('student')
            ->join('students', 'student_attendances.student_id', '=', 'students.id')
            ->orderBy('students.name');

        $query->when($request->integer('academic_year_id'), function ($query, $academicYearId) {
            $query->whereHas('session', fn ($session) => $session->where('academic_year_id', $academicYearId));
        });

        $query->when($request->integer('group_id'), function ($query, $groupId) {
            $query->whereHas('session', fn ($session) => $session->where('group_id', $groupId));
        });

        $query->when($request->integer('session_id'), function ($query, $sessionId) {
            $query->where('student_attendances.group_session_id', $sessionId);
        });

        if ($request->filled('month')) {
            $month = Carbon::parse($request->string('month')->toString());
            $query->whereHas('session', function ($session) use ($month) {
                $session->whereYear('session_date', $month->year)
                    ->whereMonth('session_date', $month->month);
            });
        }

        if ($request->filled('student_ids')) {
            $studentIds = collect(explode(',', $request->string('student_ids')->toString()))
                ->filter(fn ($id) => ctype_digit($id))
                ->map(fn ($id) => (int) $id);

            $query->whereIn('student_attendances.student_id', $studentIds);
        }

        if (in_array($request->string('status')->toString(), ['present', 'absent'], true)) {
            $query->where('student_attendances.active', $request->string('status')->toString() === 'present');
        }

        $groupedData = $query->get()->groupBy('student_id')->map(function ($studentRecords) {
            $student = $studentRecords->first()->student;

            return [
                'student' => [
                    'id' => $student?->id ?? '-',
                    'name' => $student?->name ?? __('N/A'),
                ],
                'records' => $studentRecords->map(function ($record) {
                    return [
                        'session' => [
                            'session_date' => $record->session->session_date,
                            'teacher' => $record->session->teacher?->name ?? __('N/A'),
                            'subject' => $record->session->subject?->name ?? __('N/A'),
                        ],
                        'active' => $record->active,
                    ];
                })->sortBy('session.session_date')->values(),
            ];
        })->sortBy('student.name')->values();

        abort_if($groupedData->isEmpty(), 404);

        $mpdf = new Mpdf([
            'mode' => 'utf-8',
            'format' => 'A4',
            'default_font' => 'dejavusans',
            'tempDir' => storage_path('tmp'),
            'simpleTables' => true,
            'packTableData' => true,
        ]);

        $pageIndex = 0;

        foreach ($groupedData as $studentData) {
            foreach ($studentData['records']->chunk(100) as $records) {
                if ($pageIndex > 0) {
                    $mpdf->AddPage();
                }

                $mpdf->WriteHTML(view('admin.pages.reports.print.attendance-absence', [
                    'student' => (object) $studentData['student'],
                    'records' => $records,
                    'selectedMonth' => $request->string('month')->toString(),
                    'billingMonths' => [],
                    'title' => __('Student Attendance Report'),
                    'username' => auth()->user()->name,
                ])->render());

                $pageIndex++;
            }
        }

        return response($mpdf->Output('', 'S'), 200, [
            'Content-Type' => 'application/pdf',
            'Content-Disposition' => 'inline; filename="attendance-report.pdf"',
        ]);
    }

    public function CenterExpenses(): View
    {
        return view('admin.pages.reports.center-expenses');
    }

    public function studentsPayments(): View
    {
        return view('admin.pages.reports.students-payments');
    }

    public function teachersPayments(): View
    {
        return view('admin.pages.reports.teachers-payments');
    }

    public function trackFinancials(): View
    {
        return view('admin.pages.reports.track-financials');
    }

    public function detailesStudentReport(): View
    {
        return view('admin.pages.reports.detailes-student');
    }

    public function exportFullStudentReportPdf(Request $request)
    {
        ini_set('memory_limit', '512M');

        if (function_exists('set_time_limit')) {
            set_time_limit(300);
        }

        $academicYearId = $request->integer('academic_year_id');
        $groupId = $request->integer('group_id');
        abort_unless($academicYearId && $groupId, 422);

        $month = $request->filled('month')
            ? Carbon::parse($request->string('month')->toString())
            : null;

        $students = Student::whereHas('student_group', function ($query) use ($academicYearId, $groupId) {
            $query->where('group_id', $groupId)
                ->where('academic_year_id', $academicYearId);
        })->orderBy('name');

        if ($request->filled('student_ids')) {
            $studentIds = collect(explode(',', $request->string('student_ids')->toString()))
                ->filter(fn ($id) => ctype_digit($id))
                ->map(fn ($id) => (int) $id);

            $students->whereIn('id', $studentIds);
        }

        $students = $students->get();
        abort_if($students->isEmpty(), 404);

        $group = Group::with('study_class')->find($groupId);
        $mpdf = new Mpdf([
            'mode' => 'utf-8',
            'format' => 'A4',
            'default_font' => 'dejavusans',
            'tempDir' => storage_path('tmp'),
            'simpleTables' => true,
            'packTableData' => true,
        ]);

        $pageIndex = 0;

        foreach ($students as $student) {
            $gradesQuery = ExamGrades::with([
                    'exam_enrollment.group',
                    'exam_enrollment.subject.grades',
                    'exam_enrollment.teacher',
                    'exam_enrollment.subject',
                    'exam_enrollment.grades.grade_settings',
                    'student',
                ])
                ->where('student_id', $student->id)
                ->where('academic_year_id', $academicYearId)
                ->whereHas('exam_enrollment', function ($query) use ($academicYearId, $groupId, $month) {
                    $query->where('group_id', $groupId)
                        ->where('academic_year_id', $academicYearId);

                    if ($month) {
                        $query->whereYear('test_date', $month->year)
                            ->whereMonth('test_date', $month->month);
                    }
                });

            $grades = $gradesQuery->get()->map(function ($examGrade) {
                $subject = $examGrade->exam_enrollment?->subject;
                $grading = $examGrade->grade === null
                    ? ['color' => '#ffffff', 'name' => __('the student did not attend the exam')]
                    : ($subject?->calcGrade($examGrade->grade) ?? ['color' => null, 'name' => null]);
                $gradeName = null;
                $gradeColor = null;

                foreach ($examGrade->exam_enrollment?->grades ?? [] as $grade) {
                    if ($examGrade->grade !== null && $examGrade->grade >= $grade->min_value && $examGrade->grade <= $grade->max_value) {
                        $gradeName = $grade->grade_settings?->translations->first()?->name;
                        $gradeColor = $grade->grade_settings?->color;
                        break;
                    }
                }

                return (object) [
                    'exam_grade' => $examGrade,
                    'grade_color' => $gradeColor ?? $grading['color'],
                    'grade_name' => $gradeName ?? $grading['name'],
                    'student' => $examGrade->student,
                    'exam_date' => $examGrade->exam_enrollment?->test_date,
                    'grade_value' => $examGrade->grade ?? 0,
                ];
            });

            $sessionsQuery = GroupSession::with([
                    'student_attendance' => fn ($query) => $query->where('student_id', $student->id),
                    'daily_follow_up' => fn ($query) => $query->where('student_id', $student->id),
                    'daily_follow_up.homeworkStatus',
                    'daily_follow_up.studentBehavior',
                    'daily_follow_up.dailyStudy',
                    'teacher' => fn ($query) => $query->withTrashed(),
                    'subject' => fn ($query) => $query->withTrashed(),
                ])
                ->where('academic_year_id', $academicYearId)
                ->where('group_id', $groupId)
                ->orderBy('session_date');

            if ($month) {
                $sessionsQuery->whereYear('session_date', $month->year)
                    ->whereMonth('session_date', $month->month);
            }

            $studentHasPage = false;

            $sessionsQuery->chunk(50, function ($sessions) use (
                $student,
                $grades,
                $group,
                $month,
                $mpdf,
                &$pageIndex,
                &$studentHasPage
            ) {
                $formattedSessions = $sessions->map(fn ($session) => [
                    'session_date' => $session->session_date,
                    'teacher' => $session->teacher,
                    'subject' => $session->subject,
                    'student' => $student,
                    'attendance' => $session->student_attendance->first(),
                    'daily_follow_up' => $session->daily_follow_up->first(),
                ]);

                if ($pageIndex > 0) {
                    $mpdf->AddPage();
                }

                $mpdf->WriteHTML(view('admin.pages.reports.print.full-report', [
                    'student' => $student,
                    'sessions' => $formattedSessions,
                    'grades' => $studentHasPage ? collect() : $grades,
                    'group' => $group,
                    'title' => __('Full Student Report'),
                    'username' => auth()->user()->name,
                    'selectedMonth' => $month?->format('Y-m'),
                ])->render());

                $studentHasPage = true;
                $pageIndex++;
            });

            if (!$studentHasPage && $grades->isNotEmpty()) {
                if ($pageIndex > 0) {
                    $mpdf->AddPage();
                }

                $mpdf->WriteHTML(view('admin.pages.reports.print.full-report', [
                    'student' => $student,
                    'sessions' => collect(),
                    'grades' => $grades,
                    'group' => $group,
                    'title' => __('Full Student Report'),
                    'username' => auth()->user()->name,
                    'selectedMonth' => $month?->format('Y-m'),
                ])->render());

                $pageIndex++;
            }
        }

        abort_if($pageIndex === 0, 404);

        return response($mpdf->Output('', 'S'), 200, [
            'Content-Type' => 'application/pdf',
            'Content-Disposition' => 'inline; filename="full-student-report.pdf"',
        ]);
    }

    public function stidentReportInAllGroups(): View
    {
        return view('admin.pages.reports.student-in-all-groups');
    }

    public function examGradesReport(): View
    {
        return view('admin.pages.reports.exam-grades-report');
    }

    public function monthlyStudentReport(): View
    {
        return view('admin.pages.reports.monthly-student-report');
    }

    public function print()
    {
        $html = view('')->render();
        $mpdf = new Mpdf([
            'mode' => 'utf-8',
            'format' => 'A4',
            'default_font' => 'dejavusans'
        ]);
        $mpdf->WriteHTML($html);
        return response($mpdf->Output('document.pdf', 'I'), 200)
            ->header('Content-Type', 'application/pdf')
            ->header('Content-Disposition', 'inline; filename="document.pdf"');
    }
}
