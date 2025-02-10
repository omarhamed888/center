<?php

namespace App\Http\Controllers\Admin\Settings;

use App\Models\Grades;
use App\Http\Requests\Settings\ExamEnrollmentGradesRequest;
use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Illuminate\Http\RedirectResponse;
use Illuminate\Routing\Controllers\HasMiddleware;
use Illuminate\Routing\Controllers\Middleware;
use Illuminate\Support\Facades\App;
use App\RepositoryInterface\GradeRepositoryInterface;
use Illuminate\View\View;
use DataTables;

class GradesController extends Controller implements HasMiddleware
{
    protected $gradeRepository;
    protected $subjectRepository;

    public static function middleware(): array
    {
        return [
            new Middleware('permission:View Subject Grades', only: ['index']),
            new Middleware('permission:Create Subject Grades', only: ['create', 'store']),
            new Middleware('permission:Edit Subject Grades', only: ['edit', 'update']),
            new Middleware('permission:Delete Subject Grades', only: ['destroy'])
        ];
    }

    public function __construct(GradeRepositoryInterface $gradeRepository)
    {
        $this->gradeRepository = $gradeRepository;
        $this->subjectRepository = App::make('SubjectCrudRepository');
    }

    /**
     * Display a listing of the resource.
     */
    public function index(Request $request)
    {
        if ($request->ajax()) {
            $grades = $this->gradeRepository->getAll();

            return DataTables::of($grades)
                ->addColumn('exam_name', function ($grade) {
                    return $grade->exam_enrollment->name; 
                })
                ->addColumn('final_grade', function ($grade) {
                    return $grade->exam_enrollment->final_grade;
                })
                ->addColumn('grading_type', function ($grade) {
                    return $grade->exam_enrollment->grading_type;
                })
                ->addColumn('actions', 'admin.pages.settings.grade-system.partials.actions')
                ->rawColumns(['actions'])
                ->make(true);
        }

        return view('admin.pages.settings.grade-system.index');
    }

    /**
     * Show the form for creating a new resource.
     */
    public function create(): View
    {
        return view('admin.pages.settings.grade-system.create');
    }

    /**
     * Store a newly created resource in storage.
     */
    public function store(ExamEnrollmentGradesRequest $request): RedirectResponse
    {
        try {
            $record = $this->gradeRepository->create($request->validated());
            if ($record)
                toastr()->success(__('Record successfully created.'));
            else
                return redirect()->back();
        } catch (\Exception $e) {
            dd($e);
            toastr()->error(__('Something went wrong.'));
        }
        if ($request->save == 'new') {
            return redirect()->route(auth()->getDefaultDriver().'.grades.create');
        } elseif ($request->save == 'close') {
            return redirect()->route(auth()->getDefaultDriver().'.grades.index');
        }

        return redirect()->route(auth()->getDefaultDriver().'.grades.edit', $record);
    }

    /**
     * Show the form for editing the specified resource.
     */
    public function edit($id): View
    {
        return view('admin.pages.settings.grade-system.edit', compact('id'));
    }

    /**
     * Update the specified resource in storage.
     */
    public function update(ExamEnrollmentGradesRequest $request, $grade): RedirectResponse
    {
        try {
            $record = $this->gradeRepository->update($grade, $request->validated());
            if ($record)
                toastr()->success(__('Record successfully updated.'));
            else
                return redirect()->back();  
        } catch (\Exception $e) {
            // dd($e->getMessage());
            toastr()->error(__('Something went wrong.'));  
        }
        if ($request->save == 'new') {
            return redirect()->route(auth()->getDefaultDriver().'.grades.create');
        } elseif ($request->save == 'close') {
            return redirect()->route(auth()->getDefaultDriver().'.grades.index');
        }

        return redirect()->route(auth()->getDefaultDriver().'.grades.edit', $record);
    }

    /**
     * Remove the specified resource from storage.
     */
    public function destroy($id): RedirectResponse
    {
        try {
            $return = $this->gradeRepository->delete($id);
            if (!$return)
                toastr()->error(__('You cannot delete your own account.'));
            else 
                toastr()->success(__('Record successfully deleted.'));
        } catch (\Exception $e) {
            toastr()->error(__('Something went wrong.'));  
        }
        return redirect()->back();
    }
}
