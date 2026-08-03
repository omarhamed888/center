<?php

namespace App\Http\Controllers\Admin;

use App\Authorization\Exceptions\NestAuthorizationSessionRejected;
use App\Http\Controllers\Controller;
use App\Http\Requests\Student\StudentRequest;
use App\Http\Requests\Student\StudentUpdateAccountRequest;
use App\Http\Requests\Student\StudentUpdatePasswordRequest;
use App\Imports\StudentImport;
use App\NestApi\NestAdminApiClient;
use App\NestApi\NestPeopleAdminBridge;
use DataTables;
use Excel;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Routing\Controllers\HasMiddleware;
use Illuminate\Routing\Controllers\Middleware;
use Illuminate\Support\Facades\App;
use Illuminate\View\View;
use Maatwebsite\Excel\Validators\ValidationException;
use Modules\AdminRoleAuthModule\RepositoryInterface\RolesRepositoryInterface;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;

class StudentController extends Controller implements HasMiddleware
{
    use NestPeopleAdminBridge;

    protected $studentRepository;
    protected $roleRepository;
    protected $typeRepository;
    protected $groupRepository;
    protected $paymentStatusRepository;

    public static function middleware(): array
    {
        return [
            new Middleware('permission:View Students', only: ['index']),
            new Middleware('permission:Create Students', only: ['create', 'store']),
            new Middleware('permission:Edit Students', only: ['edit', 'update', 'changeActive']),
            new Middleware('permission:Delete Students', only: ['destroy']),
        ];
    }

    public function __construct(RolesRepositoryInterface $roleRepository)
    {
        $this->studentRepository = App::make('StudentCrudRepository');
        $this->typeRepository = App::make('TypeCrudRepository');
        $this->roleRepository = $roleRepository;
        $this->groupRepository = App::make('GroupsCrudRepository');
        $this->paymentStatusRepository = App::make('PaymentStatusCrudRepository');
    }

    public function index(Request $request)
    {
        if ($request->ajax()) {
            if ($this->nestPeopleEnabled()) {
                $student = $this->nestPeopleListRows($request, 'people/students');

                return DataTables::of($student)
                    ->addColumn('role', fn ($student) => $student->role->name ?? __('Without Role'))
                    ->addColumn('actions', 'admin.pages.student.partials.actions')
                    ->addColumn('active', 'admin.pages.student.partials.active')
                    ->rawColumns(['actions', 'active', 'role'])
                    ->make(true);
            }

            $student = $this->studentRepository->getAll();

            return DataTables::of($student)
                ->addColumn('role', function ($student) {
                    return $student->role->name ?? __('Without Role');
                })
                ->addColumn('actions', 'admin.pages.student.partials.actions')
                ->addColumn('active', 'admin.pages.student.partials.active')
                ->rawColumns(['actions', 'active', 'role'])
                ->make(true);
        }

        return view('admin.pages.student.index');
    }

    public function create(): View
    {
        $roles = $this->roleRepository->getRolesByGuard('student');
        $types = $this->typeRepository->getActiveRecords();
        $groups = $this->groupRepository->getActiveGroupsWithSchedule();
        $paymentStatus = $this->paymentStatusRepository->getActiveRecords()->whereIn('id', [1, 2, 3]);

        return view('admin.pages.student.create', compact('roles', 'types', 'groups', 'paymentStatus'));
    }

    public function store(StudentRequest $request): RedirectResponse
    {
        try {
            $validated = $request->validated();
            if ($this->nestPeopleEnabled()) {
                $created = app(NestAdminApiClient::class)->post(
                    $request,
                    'people/students',
                    $this->nestPeopleMutationBody($validated, ['type_id', 'payment_status_id', 'group_ids']),
                );
                $recordId = $created['id'] ?? null;
                toastr()->success(__('Record successfully created.'));
            } else {
                $record = $this->studentRepository->create($validated);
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
            return redirect()->route(auth()->getDefaultDriver().'.students.create');
        } elseif ($request->save == 'close') {
            return redirect()->route(auth()->getDefaultDriver().'.students.index');
        }

        return redirect()->route(auth()->getDefaultDriver().'.students.edit', $recordId);
    }

    public function show($id)
    {
        if ($id != auth()->guard('student')->user()->id) {
            toastr()->error(__('It is not your profile to edit.'));

            return redirect(route(auth()->getDefaultDriver().'.students.show', auth()->guard('student')->user()->id));
        }

        return view('admin.pages.student.show');
    }

    public function edit($id): View
    {
        $student = $this->studentRepository->findById($id);
        $roles = $this->roleRepository->getRolesByGuard('student');
        $types = $this->typeRepository->getActiveRecords();
        $groups = $this->groupRepository->getActiveGroupsWithSchedule();
        $paymentStatus = $this->paymentStatusRepository->getActiveRecords()->whereIn('id', [1, 2, 3]);

        return view('admin.pages.student.edit', compact('student', 'roles', 'types', 'groups', 'paymentStatus'));
    }

    public function update(StudentRequest $request, $student): RedirectResponse
    {
        try {
            $validated = $request->validated();
            if ($this->nestPeopleEnabled()) {
                app(NestAdminApiClient::class)->put(
                    $request,
                    'people/students/'.$student,
                    $this->nestPeopleMutationBody($validated, ['type_id', 'payment_status_id', 'group_ids']),
                );
                toastr()->success(__('Record successfully updated.'));
            } else {
                $record = $this->studentRepository->update($student, $validated);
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
            return redirect()->route(auth()->getDefaultDriver().'.students.create');
        } elseif ($request->save == 'close') {
            return redirect()->route(auth()->getDefaultDriver().'.students.index');
        }

        return redirect()->back();
    }

    public function destroy(Request $request, $id): RedirectResponse
    {
        try {
            if ($this->nestPeopleEnabled()) {
                app(NestAdminApiClient::class)->delete($request, 'people/students/'.$id);
                toastr()->success(__('Record successfully deleted.'));
            } else {
                $return = $this->studentRepository->delete($id);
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
                $payload = app(NestAdminApiClient::class)->post($request, 'people/students/change-active', [
                    'id' => (string) $request->id,
                    'value' => (string) $request->value,
                ], [200]);

                return response()->json($payload);
            }

            return $this->studentRepository->active($request->id, $request->value);
        } catch (NestAuthorizationSessionRejected) {
            abort(401, 'Unauthenticated.');
        } catch (HttpExceptionInterface $e) {
            throw $e;
        } catch (\Exception $e) {
            return response()->json(['type' => 'error', 'text' => __('Something went wrong.')]);
        }
    }

    public function updateAccount(StudentUpdateAccountRequest $request)
    {
        try {
            $this->studentRepository->updateAccount($request->validated());
            toastr()->success(__('Record successfully updated.'));
        } catch (\Exception $e) {
            toastr()->error(__('Something went wrong.'));
        }

        return redirect()->back();
    }

    public function updatePassword(StudentUpdatePasswordRequest $request)
    {
        try {
            $record = $this->studentRepository->updatePassword($request->validated());
            if ($record) {
                toastr()->success(__('Record successfully updated.'));
            }
        } catch (\Exception $e) {
            toastr()->error(__('Something went wrong.'));
        }

        return redirect()->back();
    }

    public function importExcel(Request $request)
    {
        try {
            $request->validate([
                'excel_file' => 'required|mimes:xls,xlsx',
            ]);

            session()->forget('import_errors');
            $record = Excel::import(new StudentImport, $request->file('excel_file'));

            if ($record) {
                toastr()->success(__('Records successfully imported.'));
            }
        } catch (ValidationException $e) {
            $failures = $e->failures();
            $errors = [];

            foreach ($failures as $failure) {
                $errors[] = [
                    'row' => $failure->row(),
                    'error' => $failure->errors()[0],
                ];
            }
            session()->flash('import_errors', $errors);

            return redirect()->route('admin.students.index');
        }

        return redirect()->route('admin.students.index');
    }
}
