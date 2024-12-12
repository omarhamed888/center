<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\StudentGroup;
use App\Models\Group;
use App\Http\Requests\StudentGroupRequest;
use Illuminate\Routing\Controllers\Middleware;
use Illuminate\Routing\Controllers\HasMiddleware;
use Illuminate\Support\Facades\App;
use Illuminate\Http\Request;
use DataTables;

class StudentGroupController extends Controller implements HasMiddleware
{
    protected $studentGroupsRepository;

    public static function middleware(): array
    {
        return [
            new Middleware('permission:View Students Groups', only: ['index']),
            new Middleware('permission:Create Students Groups', only: ['create', 'store']),
            new Middleware('permission:Edit Students Groups', only: ['edit', 'update', 'changeActive']),
            new Middleware('permission:Delete Students Groups', only: ['destroy']),
        ];
    }

    public function __construct()
    {
        $this->studentGroupsRepository = App::make('StudentGroupsCrudRepository');
    }
    public function index(Request $request)
    {
        if ($request->ajax()) {
            $data = $this->studentGroupsRepository->getAll();
            return DataTables::of($data)
                ->editColumn('remain', function($data) {
                    return $data->student_number - $data->student_group->count();
                })
                ->addColumn('actions', function ($group) {
                    return view('admin.pages.student-groups.partials.actions', ['id' => $group->id])->render();
                })
                ->addIndexColumn()
                ->rawColumns(['remain', 'actions'])
                ->make(true);
        }

        return view('admin.pages.student-groups.index');
    }

    /**
     * Show the form for creating a new resource.
     */
    public function create(Request $request)
    {
        return view('admin.pages.student-groups.create');
    }

    /**
     * Store a newly created resource in storage.
     */
    public function store(StudentGroupRequest $request)
    {
        try {
            $group = $this->studentGroupsRepository->create($request->validated());
            toastr()->success(__('Record successfully created.'));
        } catch (\Exception $e) {
            toastr()->error(__('Something went wrong.'));
        }
        if ($request->save == 'new') {
            return redirect()->route(auth()->getDefaultDriver().'.student-groups.create');
        } elseif ($request->save == 'close') {
            return redirect()->route(auth()->getDefaultDriver().'.student-groups.index');
        }
        return redirect()->route(auth()->getDefaultDriver().'.student-groups.edit', $group->id);
    }

    /**
     * Display the specified resource.
     */
    public function show(StudentGroup $studentGroup)
    {
        //
    }

    /**
     * Show the form for editing the specified resource.
     */

    public function edit($id)
    {
        $group = Group::findOrFail($id);
        $students = $this->studentGroupsRepository->getGroupStudents($id);
        return view('admin.pages.student-groups.edit', compact('group'));
    }

    /**
     * Update the specified resource in storage.
     */
    public function update(StudentGroupRequest $request, StudentGroup $studentGroup)
    {
        //
    }

    /**
     * Remove the specified resource from storage.
     */
    public function destroy($id)
    {
        try {
            $return = $this->studentGroupsRepository->deleteById('group_id', $id);
            toastr()->success(__('Record successfully deleted.'));
        } catch (\Exception $e) {
            toastr()->error(__('Something went wrong.'));
        }

        return redirect()->back();
    }
}
