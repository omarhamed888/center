<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\ExamGrades;
use App\Http\Requests\ExamGradesRequest;
use Illuminate\Http\Request;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\App;
use Illuminate\Routing\Controllers\HasMiddleware;
use Illuminate\Routing\Controllers\Middleware;
use DataTables;

class ExamGradesController extends Controller
{
    protected $examGradeRepository, $examEnrollmentRepository, $subjectsRepository , $groupsRepository, $teachersRepository, $academicYearRepository;

    public static function middleware(): array
    {
        return [
            new Middleware('permission:View Exam Grades', only: ['index']),
            new Middleware('permission:Create Exam Grades', only: ['store']),
            new Middleware('permission:Edit Exam Grades', only: ['update', 'changeActive']),
            new Middleware('permission:Delete Exam Grades', only: ['destroy']),
        ];
    }

    public function __construct()
    {
        $this->groupsRepository = App::make('GroupsCrudRepository');
        $this->examGradeRepository = App::make('examGradesCrudRepository');
        $this->examEnrollmentRepository = App::make('examEnrollmentCrudRepository');
        $this->subjectsRepository = App::make('SubjectCrudRepository');
    }

    /**
     * Display a listing of the resource.
     */
    public function index(Request $request)
    {
        if ($request->ajax()) {
            $examGrade = $this->examGradeRepository->getAll();

            return DataTables::of($examGrade)
                ->addColumn('exam_enrollment.name', function($row) {
                    return $row->exam_enrollment->name;
                })
                ->addColumn('exam_enrollment.test_date', function($row) {
                    return $row->exam_enrollment->test_date;
                })
                ->addColumn('actions', function ($row) {
                    return view('admin.pages.exam-grade.partials.actions', ['id' => $row->id]);
                })
                ->rawColumns(['actions'])
                ->make(true);
        }
        return view('admin.pages.exam-grade.index');
    }

    /**
     * Show the form for creating a new resource.
     */
    public function create()
    {
        $exam_enrollments = $this->examEnrollmentRepository->getAll();

        return view('admin.pages.exam-grade.create',compact('exam_enrollments'));
    }

    /**
     * Store a newly created resource in storage.
     */
    public function store(ExamGradesRequest $request)
    {
        try {
            $this->examGradeRepository->create($request->validated());
            toastr()->success(__('Record successfully created.'));
        } catch (\Exception $e) {
            dd($e->getMessage());
            toastr()->error(__('Something went wrong.'));
            return redirect()->back();
        }

        if ($request->save == 'new') {
            return redirect()->route(auth()->getDefaultDriver().'.exam-grade.create');
        } elseif ($request->save == 'close') {
            return redirect()->route(auth()->getDefaultDriver().'.exam-grade.index');
        }

        return redirect()->route(auth()->getDefaultDriver().'.exam-grade.edit', $request->group_id);
    }

    public function show(){

    }

    /**
     * Show the form for editing the specified resource.
     */
    public function edit($examGradeId)
    {
        $examGrade = $this->examGradeRepository->findById($examGradeId);

        $examEnrollments = $this->examEnrollmentRepository->getAll();
        $groups = $this->groupsRepository->getActiveRecords();

        return view('admin.pages.exam-grade.edit', compact('examGrade', 'examEnrollments', 'groups'));
    }

    /**
     * Update the specified resource in storage.
     */
    public function update(ExamGradesRequest $request, $examGradeId)
    {
        try {
            $examEnrollment = ExamGrades::findOrFail($examGradeId);
            // $group = Group::findOrFail($request->group_id);

            $data = $request->validated();
            // $data['academic_year_id'] = $group->academic_year_id;
            // $data['teacher_id'] = $group->teacher_id;
            // $data['subject_id'] = $group->subject_id;

            $this->examEnrollmentRepository->update($examGradeId, $data);

            toastr()->success(__('Record successfully updated.'));
        } catch (\Exception $e) {
            dd($e);
            toastr()->error(__('Something went wrong.'));
        }

        if ($request->save == 'new') {
            return redirect()->route(auth()->getDefaultDriver() . '.exam-grade.create');
        } elseif ($request->save == 'close') {
            return redirect()->route(auth()->getDefaultDriver() . '.exam-grade.index');
        }

        return redirect()->back();
    }

    /**
     * Remove the specified resource from storage.
     */
    public function destroy($id)
    {
        try {
            $this->examGradeRepository->delete($id);
            toastr()->success(__('Record successfully deleted.'));
        } catch (\Exception $e) {
            dd($e->getMessage());
            toastr()->error(__('Something went wrong.'));
        }
        return redirect()->back();
    }
}
