<?php

namespace App\Http\Controllers\Admin\Settings;

use Illuminate\Routing\Controllers\HasMiddleware;
use Illuminate\Routing\Controllers\Middleware;
use App\Http\Requests\Settings\DailyStudyRequest;
use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\App;
use DataTables;

class DailyStudyController extends Controller implements HasMiddleware
{
    protected $dailyStudysRepository;

    public static function middleware(): array
    {
        return [
            new Middleware('permission:View Daily Studys', only: ['index']),
            new Middleware('permission:Create Daily Studys', only: ['store']),
            new Middleware('permission:Edit Daily Studys', only: ['update', 'changeActive']),
            new Middleware('permission:Delete Daily Studys', only: ['destroy']),
        ];
    }

    public function __construct()
    {
        $this->dailyStudysRepository = App::make('DailyStudysCrudRepository');
    }

    /**
     * Display a listing of the resource.
     */
    public function index(Request $request)
    {
        if( $request->ajax() ) {
            $studentBehavior = $this->dailyStudysRepository->getAll();
            return DataTables::of($studentBehavior)
                ->addColumn('colored_name', 'admin.pages.settings.daily-studies.partials.colored_name')
                ->addColumn('actions', 'admin.pages.settings.daily-studies.partials.actions')
                ->addColumn('active', 'admin.pages.settings.daily-studies.partials.active')
                ->rawColumns(['actions', 'active', 'colored_name'])
                ->make(true);
        }
        return view('admin.pages.settings.daily-studies.index');
    }

    /**
     * Store a newly created resource in storage.
     */
    public function store(DailyStudyRequest $request): RedirectResponse
    {
        try {
            $this->dailyStudysRepository->create($request->validated());
            toastr()->success(__('Record successfully created.'));

        } catch (\Exception $e) {
            toastr()->error(__('Something went wrong.'));
        }
        return redirect()->back();
    }

    /**
     * Update the specified resource in storage.
     */
    public function update(DailyStudyRequest $request, $daily_study): RedirectResponse
    {
        try {
            $this->dailyStudysRepository->update($daily_study, $request->validated());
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
            $this->dailyStudysRepository->delete($id);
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
            return $this->dailyStudysRepository->active($request->id, $request->value);
        } catch (\Exception $e) {
            return response()->json( array('type' => 'error', 'text' => __('Something went wrong.')) );
        }
    }
}
