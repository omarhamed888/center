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
use Illuminate\Support\Facades\App;
use Mpdf\Mpdf;
use Modules\AdminRoleAuthModule\RepositoryInterface\RolesRepositoryInterface;

class sheetsController extends Controller implements HasMiddleware
{
    protected $studentRepository;

    public static function middleware(): array
    {
        return [
            new Middleware('permission:View Transactions', only: ['Transactions']),
            new Middleware('permission:View Exam Grades Sheet', only: ['ExamGrades']),
            new Middleware('permission:View Attendance Sheet', only: ['Attendance']),
            new Middleware('permission:View Students Sheet', only: ['Students']),
        ];
    }

    public function __construct(RolesRepositoryInterface $roleRepository)
    {
        $this->studentRepository = App::make('StudentCrudRepository');
    }

    /**
     * Display a listing of the resource.
     */
    public function Transactions(Request $request)
    {
        return view('admin.pages.sheets.transactions');
    }

    public function ExamGrades(Request $request)
    {
        return view('admin.pages.sheets.exam-grades');
    }

    public function Attendance(Request $request)
    {
        return view('admin.pages.sheets.attendance');
    }

    public function Student(Request $request)
    {
        return view('admin.pages.sheets.students');
    }

    public function LateDues(Request $request)
    {
        return view('admin.pages.sheets.late-due');
    }

    public function StudentsCodes(Request $request)
    {
        $students = $this->studentRepository->getAll();
        return view('admin.pages.sheets.students-codes', compact('students'));
    }
}
