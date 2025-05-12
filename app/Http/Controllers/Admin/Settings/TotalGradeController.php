<?php

namespace App\Http\Controllers\Admin\Settings;

use App\Http\Requests\Settings\TotalGradeRequest;
use Illuminate\Routing\Controllers\HasMiddleware;
use Illuminate\Routing\Controllers\Middleware;
use Illuminate\Http\RedirectResponse;
use App\Http\Controllers\Controller;
use Illuminate\Support\Facades\App;
use Illuminate\Http\Request;
use App\Models\AcademicYear;
use DataTables;

class TotalGradeController extends Controller implements HasMiddleware
{
    protected $totalGradeRepository;

    public static function middleware(): array
    {
        return [
            new Middleware('permission:View Total Grades', only: ['index']),
            new Middleware('permission:Create Total Grades', only: ['store']),
            new Middleware('permission:Edit Total Grades', only: ['update', 'changeActive']),
            new Middleware('permission:Delete Total Grades', only: ['destroy']),
        ];
    }

    public function __construct()
    {
        $this->totalGradeRepository = App::make('TotalGradesCrudRepository');
    }

    /**
     * Display a listing of the resource.
     */
    public function index(Request $request)
    {
        if( $request->ajax() ) {
            $total_grades = $this->totalGradeRepository->getAll();
            return DataTables::of($total_grades)
                ->addColumn('grading_type', function($grade) {
                    return __($grade->grading_type);
                })
                ->addColumn('actions', 'admin.pages.settings.total-grades.partials.actions')
                ->rawColumns(['actions'])
                ->make(true);
        }
        return view('admin.pages.settings.total-grades.index');
    }

    public function create()
    {
        return view('admin.pages.settings.total-grades.create');
    }

    /**
     * Store a newly created resource in storage.
     */
    public function store(TotalGradeRequest $request): RedirectResponse
    {
        try {
            $grade = $this->totalGradeRepository->create($request->validated());
            toastr()->success(__('Record successfully created.'));
        } catch (\Exception $e) {
            dd($e);
            toastr()->error(__('Something went wrong.'));
        }
        if ($request->save == 'new') {
            return redirect()->route(auth()->getDefaultDriver().'.total-grades.create');
        } elseif ($request->save == 'close') {
            return redirect()->route(auth()->getDefaultDriver() . '.total-grades.index');
        }
        return redirect()->route(auth()->getDefaultDriver().'.total-grades.edit', $grade->id);
    }

    public function edit($gradeId)
    {
        $grade = $this->totalGradeRepository->findById($gradeId);
        return view('admin.pages.settings.total-grades.edit', compact('grade'));
    }

    /**
     * Update the specified resource in storage.
     */
    public function update(TotalGradeRequest $request, $total_grade): RedirectResponse
    {
        try {
            $this->totalGradeRepository->update($total_grade, $request->validated());
            toastr()->success(__('Record successfully updated.'));
        } catch (\Exception $e) {
            toastr()->error(__('Something went wrong.'));
        }
        if ($request->save == 'new') {
            return redirect()->route(auth()->getDefaultDriver() . '.total-grades.create');
        } elseif ($request->save == 'close') {
            return redirect()->route(auth()->getDefaultDriver() . '.total-grades.index');
        }

        return redirect()->back();
    }

    /**
     * Remove the specified resource from storage.
     */
    public function destroy($id): RedirectResponse
    {
        try {
            $this->totalGradeRepository->delete($id);
            toastr()->success(__('Record successfully deleted.'));
        } catch (\Exception $e) {
            // dd($e->getMessage());
            toastr()->error(__('Something went wrong.'));
        }
        return redirect()->back();
    }

    public function changeActive(Request $request)
    {
        try {
            return $this->totalGradeRepository->active($request->id, $request->value);
        } catch (\Exception $e) {
            return response()->json( array('type' => 'error', 'text' => __('Something went wrong.')) );
        }
    }
}