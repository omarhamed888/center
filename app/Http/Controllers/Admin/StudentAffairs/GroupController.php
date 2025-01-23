<?php

namespace App\Http\Controllers\Admin\StudentAffairs;

use App\Models\Group;
use App\Http\Requests\StudentAffairs\GroupRequest;
use Illuminate\Routing\Controllers\Middleware;
use Illuminate\Routing\Controllers\HasMiddleware;
use Illuminate\Support\Facades\App;
use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use DataTables;

class GroupController extends Controller implements HasMiddleware
{
    protected $groupsRepository, $studyClassesRepository, $subjectsRepository, $teachersRepository, $classroomsRepository, $academicYearRepository;

    public static function middleware(): array
    {
        return [
            new Middleware('permission:View Groups', only: ['index']),
            new Middleware('permission:Create Groups', only: ['create', 'store']),
            new Middleware('permission:Edit Groups', only: ['edit', 'update', 'changeActive']),
            new Middleware('permission:Delete Groups', only: ['destroy']),
        ];
    }

    public function __construct()
    {
        $this->groupsRepository = App::make('GroupsCrudRepository');
        $this->studyClassesRepository = App::make('StudyClassCrudRepository');
        $this->subjectsRepository = App::make('SubjectCrudRepository');
        $this->teachersRepository = App::make('TeacherCrudRepository');
        $this->classroomsRepository = App::make('ClassroomCrudRepository');
        $this->academicYearRepository = App::make('AcademicYearCrudRepository');
    }
    /**
     * Display a listing of the resource.
     */
    public function index(Request $request)
    {
        if ($request->ajax()) {

            $groups = $this->groupsRepository->getAll();

            return DataTables::of($groups)
                ->addColumn('actions', function ($group) {
                    return view('admin.pages.student-affairs.groups.partials.actions', ['id' => $group->id])->render();
                })
                ->rawColumns(['actions'])
                ->make(true);
        }
        return view('admin.pages.student-affairs.groups.index');
    }

    /**
     * Show the form for creating a new resource.
     */
    public function create()
    {
        $studyClasses = $this->studyClassesRepository->getActiveRecords();
        $subjects = $this->subjectsRepository->getActiveRecords();
        $teachers = $this->teachersRepository->getActiveRecords();
        $classrooms = $this->classroomsRepository->getActiveRecords();
        $academic_years = $this->academicYearRepository->getAll();

        return view('admin.pages.student-affairs.groups.create',compact('studyClasses', 'subjects', 'teachers', 'classrooms', 'academic_years'));
    }

    /**
     * Store a newly created resource in storage.
     */
    public function store(GroupRequest $request)
    {
        try {
            $group = $this->groupsRepository->create($request->validated());
            toastr()->success(__('Record successfully created.'));
        } catch (\Exception $e) {
            // dd($e);
            toastr()->error(__('Something went wrong.'));
        }
        if ($request->save == 'new') {
            return redirect()->route(auth()->getDefaultDriver().'.groups.create');
        } elseif ($request->save == 'close') {
            return redirect()->route(auth()->getDefaultDriver() . '.groups.index');
        }
        return redirect()->route(auth()->getDefaultDriver().'.groups.edit', $group->id);
    }

    /**
     * Show the form for editing the specified resource.
     */
    public function edit($groupId)
    {
        $group = Group::findOrFail($groupId);

        $studyClasses = $this->studyClassesRepository->getActiveRecords();
        $subjects = $this->subjectsRepository->getActiveRecords();
        $teachers = $this->teachersRepository->getActiveRecords();
        $classrooms = $this->classroomsRepository->getActiveRecords();
        $academic_years = $this->academicYearRepository->getAll();

        return view('admin.pages.student-affairs.groups.edit', compact('group', 'studyClasses', 'subjects', 'teachers', 'classrooms', 'academic_years'));
    }

    /**
     * Update the specified resource in storage.
     */
    public function update(GroupRequest $request, $id)
    {
        try {
            $this->groupsRepository->update($id, $request->validated());

            toastr()->success(__('Record successfully updated.'));
        } catch (\Exception $e) {
            // dd($e);
            toastr()->error(__('Something went wrong.'));
        }

        if ($request->save == 'new') {
            return redirect()->route(auth()->getDefaultDriver().'.groups.create');
        } elseif ($request->save == 'close') {
            return redirect()->route(auth()->getDefaultDriver().'.groups.index');
        }

        return redirect()->back();
    }

    /**
     * Remove the specified resource from storage.
     */
    public function destroy($id)
    {
        try {
            $return = $this->groupsRepository->delete($id);
            toastr()->success(__('Record successfully deleted.'));
        } catch (\Exception $e) {
            toastr()->error(__('Something went wrong.'));
        }
        return redirect()->back();
    }
}
