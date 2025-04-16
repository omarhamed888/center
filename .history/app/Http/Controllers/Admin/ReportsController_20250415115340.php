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
            new Middleware('permission:View Student Attendance Report', only: ['AttendanceAbsence']),
            new Middleware('permission:View Student Daily Follow Up Report', only: ['dailyFollowUp']),
            new Middleware('permission:View Students Without Groups Report', only: ['studentsWithoutGroups']),
            new Middleware('permission:View Students With Groups Report', only: ['studentsWithGroups']),
            new Middleware('permission:View Students Grades Report', only: ['studentsGrades']),
            new Middleware('permission:View Students Report', only: ['studentsReport']),
            new Middleware('permission:View Teachers Report', only: ['teachersReport']),
            new Middleware('permission:View Schedules Report', only: ['schedules']),
            new Middleware('permission:View Statistics Report', only: ['statistics']),
            new Middleware('permission:View Track Financials Report', only: ['trackFinancials']),
            new Middleware('permission:View Full Report', only: ['detailesStudentReport']),
            new Middleware('permission:View Monthly Student Report', only: ['    public function monthlyStudentReport(): View
']),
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

    public function schedules(Request $request)
    {
        if ($request->ajax()) {
            $schedules = GroupSchedule::with(['group.classroom'])->get();
            return DataTables::of($schedules)
                ->addColumn('day', function ($schedule) {
                    return __(WEEK_DAYES[$schedule->day_of_week]);
                })
                ->addColumn('classroom', function ($schedule) {
                    return $schedule->group->classroom->name;
                })
                ->make(true);
        }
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

    public function AttendanceAbsence(): View
    {
        return view('admin.pages.reports.attendance-absence');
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
        return view('admin.pages.reports.exam-grades-report');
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
