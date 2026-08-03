<?php

namespace Modules\AdminRoleAuthModule\Http\Controllers;

use App\Authorization\Exceptions\NestAuthorizationSessionRejected;
use App\Http\Controllers\Controller;
use App\NestApi\NestAdminApiClient;
use App\NestApi\NestPeopleAdminBridge;
use DataTables;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Routing\Controllers\HasMiddleware;
use Illuminate\Routing\Controllers\Middleware;
use Illuminate\Support\Facades\App;
use Illuminate\View\View;
use Modules\AdminRoleAuthModule\Http\Requests\Admin\AdminRequest;
use Modules\AdminRoleAuthModule\Http\Requests\Admin\UpdateAccountRequest;
use Modules\AdminRoleAuthModule\Http\Requests\Admin\UpdatePasswordRequest;
use Modules\AdminRoleAuthModule\RepositoryInterface\RolesRepositoryInterface;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;

class AdminsController extends Controller implements HasMiddleware
{
    use NestPeopleAdminBridge;

    protected $adminRepository;
    protected $roleRepository;

    public static function middleware(): array
    {
        return [
            new Middleware('permission:View Admins', only: ['index']),
            new Middleware('permission:Create Admins', only: ['create', 'store']),
            new Middleware('permission:Edit Admins', only: ['edit', 'update', 'changeActive']),
            new Middleware('permission:Delete Admins', only: ['destroy']),
        ];
    }

    public function __construct(RolesRepositoryInterface $roleRepository)
    {
        $this->adminRepository = App::make('AdminCrudRepository');
        $this->roleRepository = $roleRepository;
    }

    public function index(Request $request)
    {
        if ($request->ajax()) {
            if ($this->nestPeopleEnabled()) {
                $admins = $this->nestPeopleListRows($request, 'people/admins');

                return DataTables::of($admins)
                    ->addColumn('role', fn ($admin) => $admin->role->name ?? __('Without Role'))
                    ->addColumn('actions', 'adminroleauthmodule::admins.partials.actions')
                    ->addColumn('active', 'adminroleauthmodule::admins.partials.active')
                    ->rawColumns(['actions', 'active', 'role'])
                    ->make(true);
            }

            $admins = $this->adminRepository->getAll();

            return DataTables::of($admins)
                ->addColumn('role', function ($admin) {
                    return $admin->role->name ?? __('Without Role');
                })
                ->addColumn('actions', 'adminroleauthmodule::admins.partials.actions')
                ->addColumn('active', 'adminroleauthmodule::admins.partials.active')
                ->rawColumns(['actions', 'active', 'role'])
                ->make(true);
        }

        return view('adminroleauthmodule::admins.index');
    }

    public function create(): View
    {
        $roles = $this->roleRepository->getRolesByGuard();

        return view('adminroleauthmodule::admins.create', compact('roles'));
    }

    public function store(AdminRequest $request): RedirectResponse
    {
        try {
            $validated = $request->validated();
            if ($this->nestPeopleEnabled()) {
                $created = app(NestAdminApiClient::class)->post(
                    $request,
                    'people/admins',
                    $this->nestPeopleMutationBody($validated),
                );
                $recordId = $created['id'] ?? null;
                toastr()->success(__('Record successfully created.'));
            } else {
                $record = $this->adminRepository->create($validated);
                if (! $record) {
                    return redirect()->back();
                }
                $recordId = $record->id;
                toastr()->success(__('Record successfully created.'));
            }
        } catch (NestAuthorizationSessionRejected) {
            abort(401, 'Unauthenticated.');
        } catch (HttpExceptionInterface $e) {
            throw $e;
        } catch (\Exception $e) {
            toastr()->error(__('Something went wrong.'));

            return redirect()->back();
        }
        if ($request->save == 'new') {
            return redirect()->route('admin.admins.create');
        } elseif ($request->save == 'close') {
            return redirect()->route('admin.admins.index');
        }

        return redirect()->route('admin.admins.edit', $recordId);
    }

    public function show($id)
    {
        if ($id != auth()->guard('admin')->user()->id) {
            toastr()->error(__('It is not your profile to edit.'));

            return redirect(route('admin.admins.show', auth()->guard('admin')->user()->id));
        }

        return view('adminroleauthmodule::admins.show');
    }

    public function edit($id): View
    {
        $admin = $this->adminRepository->findById($id);
        $roles = $this->roleRepository->getRolesByGuard();

        return view('adminroleauthmodule::admins.edit', compact('admin', 'roles'));
    }

    public function update(AdminRequest $request, $admin): RedirectResponse
    {
        try {
            $validated = $request->validated();
            if ($this->nestPeopleEnabled()) {
                app(NestAdminApiClient::class)->put(
                    $request,
                    'people/admins/'.$admin,
                    $this->nestPeopleMutationBody($validated),
                );
                toastr()->success(__('Record successfully updated.'));
            } else {
                $record = $this->adminRepository->update($admin, $validated);
                if (! $record) {
                    return redirect()->back();
                }
                toastr()->success(__('Record successfully updated.'));
            }
        } catch (NestAuthorizationSessionRejected) {
            abort(401, 'Unauthenticated.');
        } catch (HttpExceptionInterface $e) {
            throw $e;
        } catch (\Exception $e) {
            toastr()->error(__('Something went wrong.'));
        }
        if ($request->save == 'new') {
            return redirect()->route('admin.admins.create');
        } elseif ($request->save == 'close') {
            return redirect()->route('admin.admins.index');
        }

        return redirect()->back();
    }

    public function destroy(Request $request, $id): RedirectResponse
    {
        try {
            if ($this->nestPeopleEnabled()) {
                app(NestAdminApiClient::class)->delete($request, 'people/admins/'.$id);
                toastr()->success(__('Record successfully deleted.'));
            } else {
                $return = $this->adminRepository->delete($id);
                if (! $return) {
                    toastr()->error(__('You cannot delete your own account.'));
                } else {
                    toastr()->success(__('Record successfully deleted.'));
                }
            }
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
            if ($this->nestPeopleEnabled()) {
                $payload = app(NestAdminApiClient::class)->post($request, 'people/admins/change-active', [
                    'id' => (string) $request->id,
                    'value' => (string) $request->value,
                ], [200]);

                return response()->json($payload);
            }

            return $this->adminRepository->active($request->id, $request->value);
        } catch (NestAuthorizationSessionRejected) {
            abort(401, 'Unauthenticated.');
        } catch (HttpExceptionInterface $e) {
            throw $e;
        } catch (\Exception $e) {
            return response()->json(['type' => 'error', 'text' => __('Something went wrong.')]);
        }
    }

    public function updateAccount(UpdateAccountRequest $request)
    {
        try {
            $this->adminRepository->updateAccount($request->validated());
            toastr()->success(__('Record successfully updated.'));
        } catch (\Exception $e) {
            toastr()->error(__('Something went wrong.'));
        }

        return redirect()->back();
    }

    public function updatePassword(UpdatePasswordRequest $request)
    {
        try {
            $record = $this->adminRepository->updatePassword($request->validated());
            if ($record) {
                toastr()->success(__('Record successfully updated.'));
            }
        } catch (\Exception $e) {
            toastr()->error(__('Something went wrong.'));
        }

        return redirect()->back();
    }
}
