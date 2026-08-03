<?php

namespace App\Http\Controllers\Admin\StudentAffairs;

use App\Authorization\Exceptions\NestAuthorizationSessionRejected;
use App\Http\Controllers\Controller;
use App\Http\Requests\StudentAffairs\GroupRequest;
use App\Models\Group;
use App\NestApi\NestAdminApiClient;
use App\NestApi\NestGroupsAdminBridge;
use DataTables;
use Illuminate\Http\Request;
use Illuminate\Routing\Controllers\HasMiddleware;
use Illuminate\Routing\Controllers\Middleware;
use Illuminate\Support\Facades\App;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;

class GroupController extends Controller implements HasMiddleware
{
    use NestGroupsAdminBridge;

    protected $groupsRepository, $studyClassesRepository, $subjectsRepository, $teachersRepository, $classroomsRepository, $academicYearRepository;

    public static function middleware(): array
    {
        return [
            new Middleware('permission:View Groups', only: ['index']),
            new Middleware('permission:Create Groups', only: ['create', 'store']),
            new Middleware('permission:Edit Groups', only: ['edit', 'update', 'changeActive']),
            new Middleware('permission:Delete Groups', only: ['destroy']),
        ];
    }

    public function __construct()
    {
        $this->groupsRepository = App::make('GroupsCrudRepository');
        $this->studyClassesRepository = App::make('StudyClassCrudRepository');
        $this->subjectsRepository = App::make('SubjectCrudRepository');
        $this->teachersRepository = App::make('TeacherCrudRepository');
        $this->classroomsRepository = App::make('ClassroomCrudRepository');
        $this->academicYearRepository = App::make('AcademicYearCrudRepository');
    }

    public function index(Request $request)
    {
        if ($request->ajax()) {
            if ($this->nestGroupsEnabled()) {
                $groups = $this->nestGroupsListRows(
                    $request,
                    'groups/groups',
                    ['id', 'name', 'student_number'],
                );

                return DataTables::of($groups)
                    ->addColumn('actions', function ($group) {
                        return view('admin.pages.student-affairs.groups.partials.actions', ['id' => $group->id])->render();
                    })
                    ->rawColumns(['actions'])
                    ->make(true);
            }

            $groups = $this->groupsRepository->getAll();

            return DataTables::of($groups)
                ->addColumn('actions', function ($group) {
                    return view('admin.pages.student-affairs.groups.partials.actions', ['id' => $group->id])->render();
                })
                ->rawColumns(['actions'])
                ->make(true);
        }

        return view('admin.pages.student-affairs.groups.index');
    }

    public function create()
    {
        $studyClasses = $this->studyClassesRepository->getActiveRecords();
        $classrooms = $this->classroomsRepository->getActiveRecords();
        $academic_years = $this->academicYearRepository->getAll();

        return view('admin.pages.student-affairs.groups.create', compact('studyClasses', 'classrooms', 'academic_years'));
    }

    public function store(GroupRequest $request)
    {
        try {
            $validated = $request->validated();
            if ($this->nestGroupsEnabled()) {
                $created = app(NestAdminApiClient::class)->post(
                    $request,
                    'groups/groups',
                    $this->nestGroupMutationBody($validated),
                );
                $groupId = $created['id'] ?? null;
                toastr()->success(__('Record successfully created.'));
            } else {
                $group = $this->groupsRepository->create($validated);
                $groupId = $group->id;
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
            return redirect()->route(auth()->getDefaultDriver().'.groups.create');
        } elseif ($request->save == 'close') {
            return redirect()->route(auth()->getDefaultDriver().'.groups.index');
        }

        return redirect()->route(auth()->getDefaultDriver().'.groups.edit', $groupId);
    }

    public function edit($groupId)
    {
        $group = Group::findOrFail($groupId);

        $studyClasses = $this->studyClassesRepository->getActiveRecords();
        $classrooms = $this->classroomsRepository->getActiveRecords();
        $academic_years = $this->academicYearRepository->getAll();

        return view('admin.pages.student-affairs.groups.edit', compact('group', 'studyClasses', 'classrooms', 'academic_years'));
    }

    public function update(GroupRequest $request, $id)
    {
        try {
            $validated = $request->validated();
            if ($this->nestGroupsEnabled()) {
                app(NestAdminApiClient::class)->put(
                    $request,
                    'groups/groups/'.$id,
                    $this->nestGroupMutationBody($validated),
                );
            } else {
                $this->groupsRepository->update($id, $validated);
            }
            toastr()->success(__('Record successfully updated.'));
        } catch (NestAuthorizationSessionRejected) {
            abort(401, 'Unauthenticated.');
        } catch (HttpExceptionInterface $e) {
            throw $e;
        } catch (\Exception $e) {
            toastr()->error(__('Something went wrong.'));
        }

        if ($request->save == 'new') {
            return redirect()->route(auth()->getDefaultDriver().'.groups.create');
        } elseif ($request->save == 'close') {
            return redirect()->route(auth()->getDefaultDriver().'.groups.index');
        }

        return redirect()->back();
    }

    public function destroy(Request $request, $id)
    {
        try {
            if ($this->nestGroupsEnabled()) {
                app(NestAdminApiClient::class)->delete($request, 'groups/groups/'.$id);
            } else {
                $this->groupsRepository->delete($id);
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
}
