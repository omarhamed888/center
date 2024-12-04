<?php

namespace App\Http\Controllers\Admin\Settings;

use Illuminate\Routing\Controllers\HasMiddleware;
use Illuminate\Routing\Controllers\Middleware;
use App\Http\Requests\Settings\StudentBehaviorRequest;
use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\App;
use App\Repositories\DBStudentBehaviorsRepository;
use DataTables;

class StudentBehaviorController extends Controller implements HasMiddleware
{
    protected $studentBehaviorsRepository;

    public static function middleware(): array
    {
        return [
            new Middleware('permission:View Student Behaviors', only: ['index']),
            new Middleware('permission:Create Student Behaviors', only: ['create', 'store']),
            new Middleware('permission:Edit Student Behaviors', only: ['edit', 'update', 'changeActive']),
            new Middleware('permission:Delete Student Behaviors', only: ['destroy']),
        ];
    }

    public function __construct()
    {
        $this->studentBehaviorsRepository = App::make('StudentBehaviorsCrudRepository');
    }

    /**
     * Display a listing of the resource.
     */
    public function index(Request $request)
    {
        if( $request->ajax() ) {
            $studentBehavior = $this->studentBehaviorsRepository->getAll();
            return DataTables::of($studentBehavior)
                ->addColumn('colored_name', 'admin.pages.settings.student-behaviors.partials.colored_name')
                ->addColumn('actions', 'admin.pages.settings.student-behaviors.partials.actions')
                ->addColumn('active', 'admin.pages.settings.student-behaviors.partials.active')
                ->rawColumns(['actions', 'active', 'colored_name'])
                ->make(true);
        }
        return view('admin.pages.settings.student-behaviors.index');
    }

    /**
     * Store a newly created resource in storage.
     */
    public function store(StudentBehaviorRequest $request): RedirectResponse
    {
        try {
            $this->studentBehaviorsRepository->create($request->validated());
            toastr()->success(__('Record successfully created.'));

        } catch (\Exception $e) {
            toastr()->error(__('Something went wrong.'));
        }
        return redirect()->back();
    }

    /**
     * Update the specified resource in storage.
     */
    public function update(StudentBehaviorRequest $request, $student_behavior): RedirectResponse
    {
        try {
            $this->studentBehaviorsRepository->update($student_behavior, $request->validated());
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
            $this->studentBehaviorsRepository->delete($id);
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
            return $this->studentBehaviorsRepository->active($request->id, $request->value);
        } catch (\Exception $e) {
            return response()->json( array('type' => 'error', 'text' => __('Something went wrong.')) );
        }
    }
}
