<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Illuminate\Http\RedirectResponse;
use Illuminate\Routing\Controllers\HasMiddleware;
use Illuminate\Routing\Controllers\Middleware;
use Illuminate\View\View;
use App\Models\Student;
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
            new Middleware('permission:View Students Without Groups Report', only: ['dailyFollowUp']),
            new Middleware('permission:View Students With Groups Report', only: ['dailyFollowUp']),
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
}
