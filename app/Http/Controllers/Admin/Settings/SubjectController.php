<?php

namespace App\Http\Controllers\Admin\Settings;

use App\Http\Requests\Settings\SubjectRequest;
use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\App;
use Illuminate\Routing\Controllers\Middleware;
use Illuminate\Routing\Controllers\HasMiddleware;
use DataTables;

class SubjectController extends Controller implements HasMiddleware
{
    protected $subjectRepository;
    protected $departmentRepository;
    protected $teacherRepository;

    public static function middleware(): array
    {
        return [
            new Middleware('permission:View Subjects', only: ['index']),
            new Middleware('permission:Create Subjects', only: ['store']),
            new Middleware('permission:Edit Subjects', only: ['update', 'changeActive']),
            new Middleware('permission:Delete Subjects', only: ['destroy']),
        ];
    }

    public function __construct()
    {
        $this->subjectRepository = App::make('SubjectCrudRepository');
        $this->departmentRepository = App::make('DepartmentCrudRepository');
        $this->teacherRepository = App::make('TeacherCrudRepository');
    }

    /**
     * Display a listing of the resource.
     */
    public function index(Request $request)
    {
        if( $request->ajax() ) {
            $subjects = $this->subjectRepository->getAll();
            return DataTables::of($subjects)
                ->editColumn('department', function($subject) {
                    return $subject->department ? $subject->department->name : 'لا يوجد';
                })
                ->editColumn('teacher', function($subject) {
                    return $subject->teacher ? $subject->teacher->name : 'لا يوجد';
                })
                ->addColumn('actions', 'admin.pages.settings.subjects.partials.actions')
                ->addColumn('active', 'admin.pages.settings.subjects.partials.active')
                ->rawColumns(['actions', 'active', 'department', 'teacher'])
                ->make(true);
        }
        $departments = $this->departmentRepository->getActiveRecords();
        $teachers = $this->teacherRepository->getActiveRecords();
        return view('admin.pages.settings.subjects.index', compact('departments', 'teachers'));
    }

    /**
     * Store a newly created resource in storage.
     */
    public function store(SubjectRequest $request): RedirectResponse
    {
        try {
            $this->subjectRepository->create($request->validated());
            toastr()->success(__('Record successfully created.'));
        } catch (\Exception $e) {
            //dd($e->getMessage());
            toastr()->error(__('Something went wrong.'));
        }
        return redirect()->back();
    }

    /**
     * Update the specified resource in storage.
     */
    public function update(SubjectRequest $request, $subject): RedirectResponse
    {
        try {
            $this->subjectRepository->update($subject, $request->validated());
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
            $this->subjectRepository->delete($id);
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
            return $this->subjectRepository->active($request->id, $request->value);
        } catch (\Exception $e) {
            return response()->json( array('type' => 'error', 'text' => __('Something went wrong.')) );
        }
    }
}
