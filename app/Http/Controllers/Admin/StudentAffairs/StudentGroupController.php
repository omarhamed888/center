<?php

namespace App\Http\Controllers\Admin\StudentAffairs;

use App\Http\Controllers\Controller;
use App\Models\StudentGroup;
use App\Models\Group;
use App\RepositoryInterface\StudentGroupInterface;
use App\Http\Requests\StudentAffairs\StudentGroupRequest;
use Illuminate\Support\Facades\App;
use Illuminate\Http\Request;
use DataTables;

class StudentGroupController extends Controller
{
    protected $studentGroupsRepository;

    public function __construct(StudentGroupInterface $studentGroupsRepository)
    {
        $this->studentGroupsRepository = $studentGroupsRepository;
    }

    public function index(Request $request)
    {        if ($request->ajax()) {
            $data = $this->studentGroupsRepository->getAll();
            return DataTables::of($data)
                /*->editColumn('remain', function($data) {
                    return $data->remain;
                })*/
                ->editColumn('student_number', function($data) {
                    return $data->student_group->count();
                })
                ->addColumn('actions', function ($group) {
                    return view('admin.pages.student-affairs.student-groups.partials.actions', ['id' => $group->id])->render();
                })
                ->addIndexColumn()
                ->rawColumns(['remain', 'student_number', 'actions'])
                ->make(true);
        }

        return view('admin.pages.student-affairs.student-groups.index');
    }

    /**
    * Show the form for creating a new resource.
    */
    public function create(Request $request)
    {
        return view('admin.pages.student-affairs.student-groups.create');
    }

    /**
     * Store a newly created resource in storage.
     */
    public function store(StudentGroupRequest $request)
    {
        try {
            $this->studentGroupsRepository->create($request->validated());
            toastr()->success(__('Record successfully created.'));
        } catch (\Exception $e) {
            // dd($e->getMessage());
            toastr()->error(__('Something went wrong.'));
            return redirect()->back();
        }

        if ($request->save == 'new') {
            return redirect()->route(auth()->getDefaultDriver().'.student-groups.create');
        } elseif ($request->save == 'close') {
            return redirect()->route(auth()->getDefaultDriver().'.student-groups.index');
        }

        return redirect()->route(auth()->getDefaultDriver().'.student-groups.edit', $request->group_id);
    }

    /**
     * Show the form for editing the specified resource.
     */
    public function edit($id)
    {
        $group = Group::findOrFail($id);
        $studentGroup = $this->studentGroupsRepository->findByGroupId($id);
        return view('admin.pages.student-affairs.student-groups.edit', compact('group', 'studentGroup'));
    }

    /**
     * Update the specified resource in storage.
     */
    public function update(StudentGroupRequest $request, $id)
    {
        try {
            $studentGroup = $this->studentGroupsRepository->update($id, $request->validated());
            toastr()->success(__('Record successfully updated.'));
        } catch (\Exception $e) {
            // dd($e->getMessage());
            toastr()->error(__('Something went wrong.'));
        }

        if ($request->save == 'new') {
            return redirect()->route(auth()->getDefaultDriver().'.student-groups.create');
        } elseif ($request->save == 'close') {
            return redirect()->route(auth()->getDefaultDriver().'.student-groups.index');
        }
        return redirect()->back();
    }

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
