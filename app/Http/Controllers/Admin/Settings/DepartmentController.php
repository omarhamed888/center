<?php

namespace App\Http\Controllers\Admin\Settings;

use App\Authorization\Exceptions\NestAuthorizationSessionRejected;
use App\Http\Requests\Settings\DepartmentRequest;
use App\Http\Controllers\Controller;
use App\NestApi\NestAdminApiClient;
use App\NestApi\NestSettingsAdminBridge;
use Illuminate\Http\Request;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\App;
use Illuminate\Routing\Controllers\HasMiddleware;
use Illuminate\Routing\Controllers\Middleware;
use DataTables;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;

class DepartmentController extends Controller implements HasMiddleware
{
    use NestSettingsAdminBridge;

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
            if ($this->nestSettingsEnabled()) {
                $departments = $this->nestSettingsListRows($request, 'settings/departments');

                return DataTables::of($departments)
                    ->addColumn('actions', 'admin.pages.settings.departments.partials.actions')
                    ->addColumn('active', 'admin.pages.settings.departments.partials.active')
                    ->rawColumns(['actions', 'active'])
                    ->make(true);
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
            if ($this->nestSettingsEnabled()) {
                app(NestAdminApiClient::class)->post($request, 'settings/departments', [
                    'name' => $request->validated()['name'],
                ]);
            } else {
                $this->departmentRepository->create($request->validated());
            }
            toastr()->success(__('Record successfully created.'));

        } catch (NestAuthorizationSessionRejected) {
            abort(401, 'Unauthenticated.');
        } catch (HttpExceptionInterface $e) {
            throw $e;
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
            $validated = $request->validated();
            if ($this->nestSettingsEnabled()) {
                app(NestAdminApiClient::class)->put($request, 'settings/departments/'.$department, [
                    'locale' => $validated['locale'],
                    'name' => $validated['name'],
                ]);
            } else {
                $this->departmentRepository->update($department, $validated);
            }
            toastr()->success(__('Record successfully updated.'));
        } catch (NestAuthorizationSessionRejected) {
            abort(401, 'Unauthenticated.');
        } catch (HttpExceptionInterface $e) {
            throw $e;
        } catch (\Exception $e) {
            toastr()->error(__('Something went wrong.'));
        }
        return redirect()->back();
    }

    /**
     * Remove the specified resource from storage.
     */
    public function destroy(Request $request, $id): RedirectResponse
    {
        try {
            if ($this->nestSettingsEnabled()) {
                app(NestAdminApiClient::class)->delete($request, 'settings/departments/'.$id);
            } else {
                $this->departmentRepository->delete($id);
            }
            toastr()->success(__('Record successfully deleted.'));
        } catch (NestAuthorizationSessionRejected) {
            abort(401, 'Unauthenticated.');
        } catch (HttpExceptionInterface $e) {
            throw $e;
        } catch (\Exception $e) {
            toastr()->error(__('Something went wrong.'));
        }
        return redirect()->back();
    }

    public function changeActive(Request $request)
    {
        try {
            if ($this->nestSettingsEnabled()) {
                $payload = app(NestAdminApiClient::class)->post($request, 'settings/departments/change-active', [
                    'id' => (string) $request->id,
                    'value' => (string) $request->value,
                ], [200]);

                return response()->json($payload);
            }

            return $this->departmentRepository->active($request->id, $request->value);
        } catch (NestAuthorizationSessionRejected) {
            abort(401, 'Unauthenticated.');
        } catch (HttpExceptionInterface $e) {
            throw $e;
        } catch (\Exception $e) {
            return response()->json( array('type' => 'error', 'text' => __('Something went wrong.')) );
        }
    }
}
