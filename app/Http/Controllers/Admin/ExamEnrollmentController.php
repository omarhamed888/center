<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\ExamEnrollment;
use App\Http\Requests\ExamEnrollmentRequest;
use Illuminate\Http\Request;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\App;
use Illuminate\Routing\Controllers\HasMiddleware;
use Illuminate\Routing\Controllers\Middleware;
use DataTables;


class ExamEnrollmentController extends Controller
{
    protected $examEnrollmentRepository, $groupsRepository, $subjectsRepository, $teachersRepository, $academicYearRepository;

    public static function middleware(): array
    {
        return [
            new Middleware('permission:View Exam Enrollment', only: ['index']),
            new Middleware('permission:Create Exam Enrollment', only: ['store']),
            new Middleware('permission:Edit Exam Enrollment', only: ['update', 'changeActive']),
            new Middleware('permission:Delete Exam Enrollment', only: ['destroy']),
        ];
    }

    public function __construct()
    {
        $this->examEnrollmentRepository = App::make('examEnrollmentCrudRepository');
        $this->groupsRepository = App::make('GroupsCrudRepository');
        $this->subjectsRepository = App::make('SubjectCrudRepository');
        $this->teachersRepository = App::make('TeacherCrudRepository');
        $this->academicYearRepository = App::make('AcademicYearCrudRepository');
    }

    /**
     * Display a listing of the resource.
     */
    public function index(Request $request)
    {
        if ($request->ajax()) {

            $examEnrollment = $this->examEnrollmentRepository->getAll();
            return DataTables::of($examEnrollment)
                ->addColumn('actions', 'admin.pages.exam-enrollment.partials.actions')
                ->rawColumns(['actions'])
                ->make(true);
        }
        return view('admin.pages.exam-enrollment.index');
    }

    /**
     * Show the form for creating a new resource.
     */
    public function create()
    {
        $groups = $this->groupsRepository->getActiveRecords();
        $subjects = $this->subjectsRepository->getActiveRecords();
        $teachers = $this->teachersRepository->getActiveRecords();
        $academic_years = $this->academicYearRepository->getAll();

        return view('admin.pages.exam-enrollment.create',compact('groups', 'subjects', 'teachers', 'academic_years'));
    }

    /**
     * Store a newly created resource in storage.
     */
    public function store(ExamEnrollmentRequest $request)
    {
        try {
            $examEnrollment = $this->examEnrollmentRepository->create($request->validated());
            toastr()->success(__('Record successfully created.'));
        } catch (\Exception $e) {
            toastr()->error(__('Something went wrong.'));
        }
        if ($request->save == 'new') {
            return redirect()->route(auth()->getDefaultDriver().'.exam-enrollment.create');
        } elseif ($request->save == 'close') {
            return redirect()->route(auth()->getDefaultDriver() . '.exam-enrollment.index');
        }
        return redirect()->route(auth()->getDefaultDriver().'.exam-enrollment.edit', $examEnrollment->id);
    }

    /**
     * Show the form for editing the specified resource.
     */
    public function edit($examEnrollmentId)
    {
        $examEnrollment = ExamEnrollment::findOrFail($examEnrollmentId);
        $groups = $this->groupsRepository->getActiveRecords();

        return view('admin.pages.exam-enrollment.edit', compact('groups', 'examEnrollment'));
    }

    /**
     * Update the specified resource in storage.
     */
    public function update(UpdateExamEnrollmentRequest $request, ExamEnrollment $examEnrollment)
    {
        //
    }

    /**
     * Remove the specified resource from storage.
     */
    public function destroy($id)
    {
        try {
            $this->examEnrollmentRepository->delete($id);
            toastr()->success(__('Record successfully deleted.'));
        } catch (\Exception $e) {
            dd($e->getMessage());
            toastr()->error(__('Something went wrong.'));
        }
        return redirect()->back();
    }
}
