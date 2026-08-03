<?php

namespace App\Http\Controllers\Admin\Settings;

use App\Authorization\Exceptions\NestAuthorizationSessionRejected;
use App\Http\Requests\Settings\DepartmentRequest;
use App\Http\Controllers\Controller;
use App\Identity\Exceptions\IdentityServiceUnavailable;
use App\Identity\IdentityConfiguration;
use App\Identity\IdentityMode;
use App\NestApi\NestAdminApiClient;
use Illuminate\Http\Request;
use App\Models\Department;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\App;
use Illuminate\Routing\Controllers\HasMiddleware;
use Illuminate\Routing\Controllers\Middleware;
use DataTables;

class DepartmentController extends Controller implements HasMiddleware
{
    protected $departmentRepository;

    public static function middleware(): array
    {
        return [
            new Middleware('permission:View Departments', only: ['index']),
            new Middleware('permission:Create Departments', only: ['store']),
            new Middleware('permission:Edit Departments', only: ['update', 'changeActive']),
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
            if ($this->nestSettingsListEnabled()) {
                return $this->indexFromNest($request);
            }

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
            // dd($e);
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
            // dd($e->getMessage());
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

    private function nestSettingsListEnabled(): bool
    {
        return IdentityConfiguration::mode(config('identity.mode')) === IdentityMode::Nest
            && config('identity.nest.runtime_settings_enabled') === true;
    }

    private function indexFromNest(Request $request)
    {
        try {
            $payload = app(NestAdminApiClient::class)->get($request, 'settings/departments');
        } catch (NestAuthorizationSessionRejected) {
            abort(401, 'Unauthenticated.');
        } catch (IdentityServiceUnavailable) {
            abort(503);
        }

        if (! array_is_list($payload)) {
            abort(503);
        }

        $departments = collect($payload)->map(function (mixed $row) {
            if (! is_array($row)
                || ! array_key_exists('id', $row)
                || ! array_key_exists('name', $row)
                || ! array_key_exists('active', $row)) {
                abort(503);
            }

            return (object) [
                'id' => $row['id'],
                'name' => is_string($row['name']) ? $row['name'] : '',
                'active' => $row['active'] ? 1 : 0,
            ];
        });

        return DataTables::of($departments)
            ->addColumn('actions', 'admin.pages.settings.departments.partials.actions')
            ->addColumn('active', 'admin.pages.settings.departments.partials.active')
            ->rawColumns(['actions', 'active'])
            ->make(true);
    }
}
