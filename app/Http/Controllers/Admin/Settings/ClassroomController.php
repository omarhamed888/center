<?php

namespace App\Http\Controllers\Admin\Settings;

use App\Http\Requests\Settings\ClassroomRequest;
use Illuminate\Routing\Controllers\HasMiddleware;
use Illuminate\Routing\Controllers\Middleware;
use App\Repositories\DBClassroomsRepository;
use Illuminate\Http\RedirectResponse;
use App\Http\Controllers\Controller;
use Illuminate\Support\Facades\App;
use Illuminate\Http\Request;
use App\Models\Classroom;
use DataTables;

class ClassroomController extends Controller implements HasMiddleware
{
    protected $classroomRepository;

    public static function middleware(): array
    {
        return [
            new Middleware('permission:View Classrooms', only: ['index']),
            new Middleware('permission:Create Classrooms', only: ['create', 'store']),
            new Middleware('permission:Edit Classrooms', only: ['edit', 'update', 'changeActive']),
            new Middleware('permission:Delete Classrooms', only: ['destroy']),
        ];
    }

    public function __construct()
    {
        $this->classroomRepository = App::make('ClassroomCrudRepository');
    }

    /**
     * Display a listing of the resource.
     */
    public function index(Request $request)
    {
        if( $request->ajax() ) {
            $classrooms = $this->classroomRepository->getAll();
            return DataTables::of($classrooms)
                ->addColumn('actions', 'admin.pages.settings.classrooms.partials.actions')
                ->addColumn('active', 'admin.pages.settings.classrooms.partials.active')
                ->rawColumns(['actions', 'active'])
                ->make(true);
        }
        return view('admin.pages.settings.classrooms.index');
    }

    /**
     * Store a newly created resource in storage.
     */
    public function store(ClassroomRequest $request): RedirectResponse
    {
        try {
            $this->classroomRepository->create($request->validated());
            toastr()->success(__('Record successfully created.'));

        } catch (\Exception $e) {
            toastr()->error(__('Something went wrong.'));
        }
        return redirect()->back();
    }

    /**
     * Update the specified resource in storage.
     */
    public function update(ClassroomRequest $request, $classrooms): RedirectResponse
    {
        try {
            $this->classroomRepository->update($classrooms, $request->validated());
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
            $this->classroomRepository->delete($id);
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
            return $this->classroomRepository->active($request->id, $request->value);
        } catch (\Exception $e) {
            return response()->json( array('type' => 'error', 'text' => __('Something went wrong.')) );
        }
    }
}
