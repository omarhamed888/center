<?php

namespace App\Http\Controllers\Admin\Settings;

use App\Authorization\Exceptions\NestAuthorizationSessionRejected;
use App\Http\Controllers\Controller;
use App\Http\Requests\Settings\SubjectRequest;
use App\NestApi\NestAdminApiClient;
use App\NestApi\NestSettingsAdminBridge;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Routing\Controllers\HasMiddleware;
use Illuminate\Routing\Controllers\Middleware;
use Illuminate\Support\Facades\App;
use DataTables;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;

class SubjectController extends Controller implements HasMiddleware
{
    use NestSettingsAdminBridge;

    protected $subjectRepository;
    protected $departmentRepository;
    protected $teacherRepository;

    public static function middleware(): array
    {
        return [
            new Middleware('permission:View Subjects', only: ['index']),
            new Middleware('permission:Create Subjects', only: ['store']),
            new Middleware('permission:Edit Subjects', only: ['update', 'changeActive']),
            new Middleware('permission:Delete Subjects', only: ['destroy']),
        ];
    }

    public function __construct()
    {
        $this->subjectRepository = App::make('SubjectCrudRepository');
        $this->departmentRepository = App::make('DepartmentCrudRepository');
        $this->teacherRepository = App::make('TeacherCrudRepository');
    }

    public function index(Request $request)
    {
        if ($request->ajax()) {
            if ($this->nestSettingsEnabled()) {
                $subjects = $this->nestSettingsListRows($request, 'settings/subjects');

                return DataTables::of($subjects)
                    ->editColumn('department', function ($subject) {
                        if (is_string($subject->department_name ?? null) && $subject->department_name !== '') {
                            return $subject->department_name;
                        }

                        return $subject->department_id ? (string) $subject->department_id : null;
                    })
                    ->addColumn('actions', 'admin.pages.settings.subjects.partials.actions')
                    ->addColumn('active', 'admin.pages.settings.subjects.partials.active')
                    ->rawColumns(['actions', 'active', 'department'])
                    ->make(true);
            }

            $subjects = $this->subjectRepository->getAll();

            return DataTables::of($subjects)
                ->editColumn('department', function ($subject) {
                    return $subject->department ? $subject->department->name : 'لا يوجد';
                })
                ->addColumn('actions', 'admin.pages.settings.subjects.partials.actions')
                ->addColumn('active', 'admin.pages.settings.subjects.partials.active')
                ->rawColumns(['actions', 'active', 'department'])
                ->make(true);
        }
        $departments = $this->departmentRepository->getActiveRecords();
        $teachers = $this->teacherRepository->getActiveRecords();

        return view('admin.pages.settings.subjects.index', compact('departments', 'teachers'));
    }

    public function store(SubjectRequest $request): RedirectResponse
    {
        try {
            $validated = $request->validated();
            if ($this->nestSettingsEnabled()) {
                $body = ['name' => $validated['name']];
                if (! empty($validated['department_id'])) {
                    $body['department_id'] = (string) $validated['department_id'];
                }
                app(NestAdminApiClient::class)->post($request, 'settings/subjects', $body);
            } else {
                $this->subjectRepository->create($validated);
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

    public function update(SubjectRequest $request, $subject): RedirectResponse
    {
        try {
            $validated = $request->validated();
            if ($this->nestSettingsEnabled()) {
                $body = [
                    'locale' => $validated['locale'],
                    'name' => $validated['name'],
                ];
                if (array_key_exists('department_id', $validated)) {
                    $body['department_id'] = $validated['department_id'] === null || $validated['department_id'] === ''
                        ? null
                        : (string) $validated['department_id'];
                }
                app(NestAdminApiClient::class)->put($request, 'settings/subjects/'.$subject, $body);
            } else {
                $this->subjectRepository->update($subject, $validated);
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

    public function destroy(Request $request, $id): RedirectResponse
    {
        try {
            if ($this->nestSettingsEnabled()) {
                app(NestAdminApiClient::class)->delete($request, 'settings/subjects/'.$id);
            } else {
                $this->subjectRepository->delete($id);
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
                $payload = app(NestAdminApiClient::class)->post($request, 'settings/subjects/change-active', [
                    'id' => (string) $request->id,
                    'value' => (string) $request->value,
                ], [200]);

                return response()->json($payload);
            }

            return $this->subjectRepository->active($request->id, $request->value);
        } catch (NestAuthorizationSessionRejected) {
            abort(401, 'Unauthenticated.');
        } catch (HttpExceptionInterface $e) {
            throw $e;
        } catch (\Exception $e) {
            return response()->json(['type' => 'error', 'text' => __('Something went wrong.')]);
        }
    }
}
