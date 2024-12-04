<?php

namespace App\Http\Controllers\Admin\Settings;

use App\Http\Controllers\Controller;
use App\Http\Requests\Settings\StudyClassRequest;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\App;
use Illuminate\Http\Request;
use Illuminate\Routing\Controllers\HasMiddleware;
use Illuminate\Routing\Controllers\Middleware;
use DataTables;

class StudyClassController extends Controller implements HasMiddleware
{
    protected $studyClassRepository;

    public static function middleware(): array
    {
        return [
            new Middleware('permission:View Study Classes', only: ['index']),
            new Middleware('permission:Create Study Classes', only: ['create', 'store']),
            new Middleware('permission:Edit Study Classes', only: ['edit', 'update', 'changeActive']),
            new Middleware('permission:Delete Study Classes', only: ['destroy']),
        ];
    }

    public function __construct()
    {
        $this->studyClassRepository = App::make('StudyClassCrudRepository');
    }

    /**
     * Display a listing of the resource.
     */
    public function index(Request $request)
    {
        if( $request->ajax() ) {
            $study_classes = $this->studyClassRepository->getAll();
            return DataTables::of($study_classes)
                ->addColumn('actions', 'admin.pages.settings.study-classes.partials.actions')
                ->addColumn('active', 'admin.pages.settings.study-classes.partials.active')
                ->rawColumns(['actions', 'active'])
                ->make(true);
        }
        return view('admin.pages.settings.study-classes.index');
    }

    /**
     * Store a newly created resource in storage.
     */
    public function store(StudyClassRequest $request): RedirectResponse
    {
        try {
            $this->studyClassRepository->create($request->validated());
            toastr()->success(__('Record successfully created.'));

        } catch (\Exception $e) {
            toastr()->error(__('Something went wrong.'));
        }
        return redirect()->back();
    }

    /**
     * Update the specified resource in storage.
     */
    public function update(StudyClassRequest $request, $study_class): RedirectResponse
    {
        try {
            $this->studyClassRepository->update($study_class, $request->validated());
            toastr()->success(__('Record successfully updated.'));
        } catch (\Exception $e) {
            dd($e);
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
            $this->studyClassRepository->delete($id);
            toastr()->success(__('Record successfully deleted.'));
        } catch (\Exception $e) {
            dd($e->getMessage());
            toastr()->error(__('Something went wrong.'));
        }
        return redirect()->back();
    }

    public function changeActive(Request $request)
    {
        try {
            return $this->studyClassRepository->active($request->id, $request->value);
        } catch (\Exception $e) {
            dd($e->getMessage());
            return response()->json( array('type' => 'error', 'text' => __('Something went wrong.')) );
        }
    }
}
