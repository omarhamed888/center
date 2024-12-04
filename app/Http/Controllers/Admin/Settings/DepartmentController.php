<?php

namespace App\Http\Controllers\Admin\Settings;

use App\Http\Requests\Settings\DepartmentRequest;
use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use App\Models\Department;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\App;
use DataTables;
use App\Repositories\DBDepartmentsRepository;
use Illuminate\Routing\Controllers\HasMiddleware;
use Illuminate\Routing\Controllers\Middleware;

class DepartmentController extends Controller implements HasMiddleware
{
    protected $departmentRepository;

    public static function middleware(): array
    {
        return [
            new Middleware('permission:View Departments', only: ['index']),
            new Middleware('permission:Create Departments', only: ['create', 'store']),
            new Middleware('permission:Edit Departments', only: ['edit', 'update', 'changeActive']),
            new Middleware('permission:Delete Departments', only: ['destroy']),
        ];
    }

    public function __construct()
    {
        $this->departmentRepository = App::make('DepartmentCrudRepository');
    }

    /**
     * Display a listing of the resource.
     */
    public function index(Request $request)
    {
        if( $request->ajax() ) {
            $departments = $this->departmentRepository->getAll();
            return DataTables::of($departments)
                ->addColumn('actions', 'admin.pages.settings.departments.partials.actions')
                ->addColumn('active', 'admin.pages.settings.departments.partials.active')
                ->rawColumns(['actions', 'active'])
                ->make(true);
        }
        return view('admin.pages.settings.departments.index');
    }

    /**
     * Store a newly created resource in storage.
     */
    public function store(DepartmentRequest $request): RedirectResponse
    {
        try {
            $this->departmentRepository->create($request->validated());
            toastr()->success(__('Record successfully created.'));
            
        } catch (\Exception $e) {
            toastr()->error(__('Something went wrong.'));  
        }
        return redirect()->back();
    }

    /**
     * Update the specified resource in storage.
     */
    public function update(DepartmentRequest $request, $department): RedirectResponse
    {
        try {
            $this->departmentRepository->update($department, $request->validated());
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
            $this->departmentRepository->delete($id);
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
            return $this->departmentRepository->active($request->id, $request->value);
        } catch (\Exception $e) {
            return response()->json( array('type' => 'error', 'text' => __('Something went wrong.')) );
        }
    }
}
