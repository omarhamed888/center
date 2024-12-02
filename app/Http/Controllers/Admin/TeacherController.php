<?php

namespace App\Http\Controllers\Admin;

use App\Models\Teacher;
use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Illuminate\Http\RedirectResponse;
use Modules\AdminRoleAuthModule\RepositoryInterface\RolesRepositoryInterface;
use App\Http\Requests\Teacher\TeacherRequest;
use App\Http\Requests\Teacher\TeacherUpdateAccountRequest;
use App\Http\Requests\Teacher\TeacherUpdatePasswordRequest;
use Illuminate\Routing\Controllers\HasMiddleware;
use Illuminate\Routing\Controllers\Middleware;
use Spatie\Permission\Middleware\PermissionMiddleware;
use Spatie\Permission\Middleware\RoleMiddleware;
use Illuminate\Support\Facades\App;
use Illuminate\View\View;
use DataTables;

class TeacherController extends Controller
{
    protected $teacherRepository;
    protected $roleRepository;

    public static function middleware(): array
    {
        return [
            new Middleware(['permission:View Teachers,guard:teacher'], only: ['index']),
            //'permission:'.auth()->getDefaultDriver().'|View Teachers',
            //new Middleware(PermissionMiddleware::using('View Teachers,'.auth()->getDefaultDriver()), only:['index']),
            //new Middleware('permission:View Teachers,guard:'.auth()->getDefaultDriver(), only: ['index']),
            /*new Middleware('permission:Create Teachers', only: ['create', 'store']),
            new Middleware('permission:Edit Teachers', only: ['edit', 'update', 'changeActive']),
            new Middleware('permission:Delete Teachers', only: ['destroy']),*/
        ];
    }

    public function __construct(RolesRepositoryInterface $roleRepository)
    {
        $this->teacherRepository = App::make('TeacherCrudRepository');
        $this->roleRepository = $roleRepository;
    }

    /**
     * Display a listing of the resource.
     */
    public function index(Request $request)
    {
        if( $request->ajax() ) {
            $teacher = $this->teacherRepository->getAll();
            return DataTables::of($teacher)
                ->addColumn('role', function ($teacher) {
                    return $teacher->role->name ?? __('Without Role');
                })
                ->addColumn('actions', 'admin.pages.teacher.partials.actions')
                ->addColumn('active', 'admin.pages.teacher.partials.active')
                ->rawColumns(['actions', 'active', 'role'])
                ->make(true);
        }
        return view('admin.pages.teacher.index');
    }

    /**
     * Show the form for creating a new resource.
     */
    public function create(): View
    {
        $roles = $this->roleRepository->getRolesByGuard('teacher');
        return view('admin.pages.teacher.create', compact('roles'));
    }

    /**
     * Store a newly created resource in storage.
     */
    public function store(TeacherRequest $request): RedirectResponse
    {
        try {
            $record = $this->teacherRepository->create($request->validated());
            if ($record)
                toastr()->success(__('Record successfully created.'));
            else
                return redirect()->back();
        } catch (\Exception $e) {
            //dd($e->getMessage());
            toastr()->error(__('Something went wrong.'));
        }
        if ($request->save == 'new') {
            return redirect()->route(auth()->getDefaultDriver().'.teachers.create');
        } elseif ($request->save == 'close') {
            return redirect()->route(auth()->getDefaultDriver().'.teachers.index');
        }

        return redirect()->route(auth()->getDefaultDriver().'.teachers.edit', $record->id);
    }

    /**
     * Display the specified resource.
     */
    public function show($id)
    {   
        if ($id != auth()->guard('teacher')->user()->id) {
            toastr()->error(__('It is not your profile to edit.'));
            return redirect(route(auth()->getDefaultDriver().'.teachers.show', auth()->guard('teacher')->user()->id));
        }
        return view('admin.pages.teacher.show');
    }

    /**
     * Show the form for editing the specified resource.
     */
    public function edit($id): View
    {
        $teacher = $this->teacherRepository->findById($id);
        $roles = $this->roleRepository->getRolesByGuard();
        return view('admin.pages.teacher.edit', compact('teacher', 'roles'));
    }

    /**
     * Update the specified resource in storage.
     */
    public function update(TeacherRequest $request, $teacher): RedirectResponse
    {
        try {
            $record = $this->teacherRepository->update($teacher, $request->validated());
            if ($record)
                toastr()->success(__('Record successfully updated.'));
            else
                return redirect()->back();  
        } catch (\Exception $e) {
            //dd($e->getMessage());
            toastr()->error(__('Something went wrong.'));  
        }
        if ($request->save == 'new') {
            return redirect()->route(auth()->getDefaultDriver().'.teachers.create');
        } elseif ($request->save == 'close') {
            return redirect()->route(auth()->getDefaultDriver().'.teachers.index');
        }

        return redirect()->back();
    }

    /**
     * Remove the specified resource from storage.
     */
    public function destroy($id): RedirectResponse
    {
        try {
            $return = $this->teacherRepository->delete($id);
            if (!$return)
                toastr()->error(__('You cannot delete your own account.'));
            else 
                toastr()->success(__('Record successfully deleted.'));
        } catch (\Exception $e) {
            toastr()->error(__('Something went wrong.'));  
        }
        return redirect()->back();
    }

    public function changeActive(Request $request)
    {
        try {
            return $this->teacherRepository->active($request->id, $request->value);
        } catch (\Exception $e) {
            return response()->json( array('type' => 'error', 'text' => __('Something went wrong.')) );
        }
    }

    public function updateAccount(TeacherUpdateAccountRequest $request)
    {
        try {
            $record = $this->teacherRepository->updateAccount($request->validated());
            toastr()->success(__('Record successfully updated.'));
        } catch (\Exception $e) {
            toastr()->error(__('Something went wrong.'));
        }
        return redirect()->back();
    }

    public function updatePassword(TeacherUpdatePasswordRequest $request)
    {
        try {
            $record = $this->teacherRepository->updatePassword($request->validated());
            if ($record) 
                toastr()->success(__('Record successfully updated.'));
        } catch (\Exception $e) {
            toastr()->error(__('Something went wrong.'));
        }
        return redirect()->back();
    }
}
