<?php

namespace App\Http\Controllers\Admin\Settings;

use App\Http\Requests\Settings\AcademicYearRequest;
use Illuminate\Routing\Controllers\HasMiddleware;
use Illuminate\Routing\Controllers\Middleware;
use Illuminate\Http\RedirectResponse;
use App\Http\Controllers\Controller;
use Illuminate\Support\Facades\App;
use Illuminate\Http\Request;
use App\Models\AcademicYear;
use DataTables;

class AcademicYearController extends Controller implements HasMiddleware
{
    protected $academicYearRepository;

    public static function middleware(): array
    {
        return [
            new Middleware('permission:View Academic Years', only: ['index']),
            new Middleware('permission:Create Academic Years', only: ['store']),
            new Middleware('permission:Edit Academic Years', only: ['update', 'changeActive']),
            new Middleware('permission:Delete Academic Years', only: ['destroy']),
        ];
    }

    public function __construct()
    {
        $this->academicYearRepository = App::make('AcademicYearCrudRepository');
    }

    /**
     * Display a listing of the resource.
     */
    public function index(Request $request)
    {
        if( $request->ajax() ) {
            $academic_years = $this->academicYearRepository->getAll();
            return DataTables::of($academic_years)
                ->addColumn('actions', 'admin.pages.settings.academic-years.partials.actions')
                ->rawColumns(['actions'])
                ->make(true);
        }
        return view('admin.pages.settings.academic-years.index');
    }

    /**
     * Store a newly created resource in storage.
     */
    public function store(AcademicYearRequest $request): RedirectResponse
    {
        try {
            $this->academicYearRepository->create($request->validated());
            toastr()->success(__('Record successfully created.'));
        } catch (\Exception $e) {
            toastr()->error(__('Something went wrong.'));
        }
        return redirect()->back();
    }

    /**
     * Update the specified resource in storage.
     */
    public function update(AcademicYearRequest $request, $academic_year): RedirectResponse
    {
        try {
            $this->academicYearRepository->update($academic_year, $request->validated());
            toastr()->success(__('Record successfully updated.'));
        } catch (\Exception $e) {
            toastr()->error(__('Something went wrong.'));
        }
        return redirect()->back();
    }

    /**
     * Remove the specified resource from storage.
     */
    public function destroy($id): RedirectResponse
    {
        try {
            $this->academicYearRepository->delete($id);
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
            return $this->academicYearRepository->active($request->id, $request->value);
        } catch (\Exception $e) {
            return response()->json( array('type' => 'error', 'text' => __('Something went wrong.')) );
        }
    }
}
