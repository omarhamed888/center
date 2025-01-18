<?php

namespace App\Http\Controllers\Admin\StudentAffairs;

use App\Http\Controllers\Controller;
use App\Models\StudentGroup;
use Illuminate\Routing\Controllers\HasMiddleware;
use Illuminate\Routing\Controllers\Middleware;
use App\RepositoryInterface\StudentGroupInterface;
use App\Http\Requests\StudentAffairs\StudentGroupRequest;
use Illuminate\Support\Facades\App;
use Illuminate\Http\Request;
use DataTables;

class StudentGroupController extends Controller implements HasMiddleware
{
    protected $studentGroupsRepository, $groupsRepository;

    public static function middleware(): array
    {
        return [
            new Middleware('permission:View Students Groups', only: ['index']),
            new Middleware('permission:Create Students Groups', only: ['create', 'store']),
            new Middleware('permission:Edit Students Groups', only: ['edit', 'update']),
            new Middleware('permission:Delete Students Groups', only: ['destroy']),
        ];
    }

    public function __construct(StudentGroupInterface $studentGroupsRepository)
    {
        $this->groupsRepository = App::make('GroupsCrudRepository');
        $this->studentGroupsRepository = $studentGroupsRepository;
    }

    public function index(Request $request)
    {        if ($request->ajax()) {
            $data = $this->studentGroupsRepository->getAll();
            return DataTables::of($data)
                ->addColumn('actions', 'admin.pages.student-affairs.student-groups.partials.actions')
                ->addIndexColumn()
                ->rawColumns(['actions'])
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
        $group = $this->groupsRepository->findById($id);
        if ($group)
            return view('admin.pages.student-affairs.student-groups.edit', compact('group'));

        toastr()->error(__('Something went wrong.'));
        return redirect()->route(auth()->getDefaultDriver().'.student-groups.index');
    }

    /**
     * Update the specified resource in storage.
     */
    public function update(StudentGroupRequest $request, $id)
    {
        try {
            $studentGroup = $this->studentGroupsRepository->update($request->validated());
            toastr()->success(__('Record successfully updated.'));
        } catch (\Exception $e) {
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
            $group = $this->groupsRepository->findById($id);
            $return = $this->studentGroupsRepository->delete($id, $group->academic_year_id);
            toastr()->success(__('Record successfully deleted.'));
        } catch (\Exception $e) {
            toastr()->error(__('Something went wrong.'));
        }
        return redirect()->back();
    }
}
