<?php

namespace App\Http\Controllers\Admin\Settings;

use Illuminate\Routing\Controllers\HasMiddleware;
use Illuminate\Routing\Controllers\Middleware;
use App\Http\Requests\Settings\GradeSettingsRequest;
use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\App;
use DataTables;

class GradeSettingController extends Controller implements HasMiddleware
{
    protected $gradeSettingsRepository;

    public static function middleware(): array
    {
        return [
            new Middleware('permission:View Grade Setting', only: ['index']),
            new Middleware('permission:Create Grade Setting', only: ['store']),
            new Middleware('permission:Edit Grade Setting', only: ['update', 'changeActive']),
            new Middleware('permission:Delete Grade Setting', only: ['destroy']),
        ];
    }

    public function __construct()
    {
        $this->gradeSettingsRepository = App::make('GradeSettingsCrudRepository');
    }

    /**
     * Display a listing of the resource.
     */
    public function index(Request $request)
    {
        if( $request->ajax() ) {
            $statuses = $this->gradeSettingsRepository->getAll();
            return DataTables::of($statuses)
                ->addColumn('colored_name', 'admin.pages.settings.grade-settings.partials.colored_name')
                ->addColumn('actions', 'admin.pages.settings.grade-settings.partials.actions')
                ->addColumn('active', 'admin.pages.settings.grade-settings.partials.active')
                ->rawColumns(['actions', 'active', 'colored_name'])
                ->make(true);
        }
        return view('admin.pages.settings.grade-settings.index');
    }

    /**
     * Store a newly created resource in storage.
     */
    public function store(GradeSettingsRequest $request): RedirectResponse
    {
        try {
            $this->gradeSettingsRepository->create($request->validated());
            toastr()->success(__('Record successfully created.'));

        } catch (\Exception $e) {
            // dd($e);
            toastr()->error(__('Something went wrong.'));
        }
        return redirect()->back();
    }

    /**
     * Update the specified resource in storage.
     */
    public function update(GradeSettingsRequest $request, $grade_settings): RedirectResponse
    {
        try {
            $this->gradeSettingsRepository->update($grade_settings, $request->validated());
            toastr()->success(__('Record successfully updated.'));
        } catch (\Exception $e) {
            // dd($e);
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
            $this->gradeSettingsRepository->delete($id);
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
            return $this->gradeSettingsRepository->active($request->id, $request->value);
        } catch (\Exception $e) {
            return response()->json( array('type' => 'error', 'text' => __('Something went wrong.')) );
        }
    }
}
