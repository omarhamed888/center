<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\StudentGroup;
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
            /*$studentGroups = Group::join('group_translations', 'groups.id', '=', 'group_translations.group_id')
                ->where('group_translations.locale', app()->getLocale())
                ->select(
                    'groups.id',
                    'group_translations.name',
                    'groups.student_number',
                    \DB::raw('(groups.student_number - (SELECT COUNT(*) FROM student_groups WHERE student_groups.group_id = groups.id)) AS remain')
                );*/
            $data = $this->studentGroupsRepository->getAll();
            return DataTables::of($data)
                ->editColumn('remain', function($data) {
                    return $data->student_number - $data->student_group->count();
                })
                ->addIndexColumn()
                ->rawColumns(['remain'])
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
    public function edit(StudentGroup $studentGroup)
    {
        //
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
    public function destroy(StudentGroup $studentGroup)
    {
        //
    }
}
