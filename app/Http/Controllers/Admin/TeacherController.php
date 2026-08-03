<?php

namespace App\Http\Controllers\Admin;

use App\Authorization\Exceptions\NestAuthorizationSessionRejected;
use App\Http\Controllers\Controller;
use App\Http\Requests\Teacher\TeacherRequest;
use App\Http\Requests\Teacher\TeacherUpdateAccountRequest;
use App\Http\Requests\Teacher\TeacherUpdatePasswordRequest;
use App\NestApi\NestAdminApiClient;
use App\NestApi\NestPeopleAdminBridge;
use DataTables;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Routing\Controllers\HasMiddleware;
use Illuminate\Routing\Controllers\Middleware;
use Illuminate\Support\Facades\App;
use Illuminate\View\View;
use Modules\AdminRoleAuthModule\RepositoryInterface\RolesRepositoryInterface;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;

class TeacherController extends Controller implements HasMiddleware
{
    use NestPeopleAdminBridge;

    protected $teacherRepository;
    protected $roleRepository;

    public static function middleware(): array
    {
        return [
            new Middleware('permission:View Teachers', only: ['index']),
            new Middleware('permission:Create Teachers', only: ['create', 'store']),
            new Middleware('permission:Edit Teachers', only: ['edit', 'update', 'changeActive']),
            new Middleware('permission:Delete Teachers', only: ['destroy']),
        ];
    }

    public function __construct(RolesRepositoryInterface $roleRepository)
    {
        $this->teacherRepository = App::make('TeacherCrudRepository');
        $this->roleRepository = $roleRepository;
    }

    public function index(Request $request)
    {
        if ($request->ajax()) {
            if ($this->nestPeopleEnabled()) {
                $teacher = $this->nestPeopleListRows($request, 'people/teachers');

                return DataTables::of($teacher)
                    ->addColumn('role', fn ($teacher) => $teacher->role->name ?? __('Without Role'))
                    ->addColumn('actions', 'admin.pages.teacher.partials.actions')
                    ->addColumn('active', 'admin.pages.teacher.partials.active')
                    ->rawColumns(['actions', 'active', 'role'])
                    ->make(true);
            }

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

    public function create(): View
    {
        $roles = $this->roleRepository->getRolesByGuard('teacher');

        return view('admin.pages.teacher.create', compact('roles'));
    }

    public function store(TeacherRequest $request): RedirectResponse
    {
        try {
            $validated = $request->validated();
            if ($this->nestPeopleEnabled()) {
                $created = app(NestAdminApiClient::class)->post(
                    $request,
                    'people/teachers',
                    $this->nestPeopleMutationBody($validated),
                );
                $recordId = $created['id'] ?? null;
                toastr()->success(__('Record successfully created.'));
            } else {
                $record = $this->teacherRepository->create($validated);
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
            return redirect()->route(auth()->getDefaultDriver().'.teachers.create');
        } elseif ($request->save == 'close') {
            return redirect()->route(auth()->getDefaultDriver().'.teachers.index');
        }

        return redirect()->route(auth()->getDefaultDriver().'.teachers.edit', $recordId);
    }

    public function show($id)
    {
        if ($id != auth()->guard('teacher')->user()->id) {
            toastr()->error(__('It is not your profile to edit.'));

            return redirect(route(auth()->getDefaultDriver().'.teachers.show', auth()->guard('teacher')->user()->id));
        }

        return view('admin.pages.teacher.show');
    }

    public function edit($id): View
    {
        $teacher = $this->teacherRepository->findById($id);
        $roles = $this->roleRepository->getRolesByGuard('teacher');

        return view('admin.pages.teacher.edit', compact('teacher', 'roles'));
    }

    public function update(TeacherRequest $request, $teacher): RedirectResponse
    {
        try {
            $validated = $request->validated();
            if ($this->nestPeopleEnabled()) {
                app(NestAdminApiClient::class)->put(
                    $request,
                    'people/teachers/'.$teacher,
                    $this->nestPeopleMutationBody($validated),
                );
                toastr()->success(__('Record successfully updated.'));
            } else {
                $record = $this->teacherRepository->update($teacher, $validated);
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
            return redirect()->route(auth()->getDefaultDriver().'.teachers.create');
        } elseif ($request->save == 'close') {
            return redirect()->route(auth()->getDefaultDriver().'.teachers.index');
        }

        return redirect()->back();
    }

    public function destroy(Request $request, $id): RedirectResponse
    {
        try {
            if ($this->nestPeopleEnabled()) {
                app(NestAdminApiClient::class)->delete($request, 'people/teachers/'.$id);
                toastr()->success(__('Record successfully deleted.'));
            } else {
                $return = $this->teacherRepository->delete($id);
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
                $payload = app(NestAdminApiClient::class)->post($request, 'people/teachers/change-active', [
                    'id' => (string) $request->id,
                    'value' => (string) $request->value,
                ], [200]);

                return response()->json($payload);
            }

            return $this->teacherRepository->active($request->id, $request->value);
        } catch (NestAuthorizationSessionRejected) {
            abort(401, 'Unauthenticated.');
        } catch (HttpExceptionInterface $e) {
            throw $e;
        } catch (\Exception $e) {
            return response()->json(['type' => 'error', 'text' => __('Something went wrong.')]);
        }
    }

    public function updateAccount(TeacherUpdateAccountRequest $request)
    {
        try {
            $this->teacherRepository->updateAccount($request->validated());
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
            if ($record) {
                toastr()->success(__('Record successfully updated.'));
            }
        } catch (\Exception $e) {
            toastr()->error(__('Something went wrong.'));
        }

        return redirect()->back();
    }
}
