<?php

namespace App\Http\Controllers\Admin\StudentAffairs;

use App\Authorization\Exceptions\NestAuthorizationSessionRejected;
use App\Http\Controllers\Controller;
use App\Http\Requests\StudentAffairs\StudentGroupRequest;
use App\NestApi\NestAdminApiClient;
use App\NestApi\NestGroupsAdminBridge;
use App\RepositoryInterface\StudentGroupInterface;
use DataTables;
use Illuminate\Http\Request;
use Illuminate\Routing\Controllers\HasMiddleware;
use Illuminate\Routing\Controllers\Middleware;
use Illuminate\Support\Facades\App;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;

class StudentGroupController extends Controller implements HasMiddleware
{
    use NestGroupsAdminBridge;

    protected $studentGroupsRepository, $groupsRepository;

    public static function middleware(): array
    {
        return [
            new Middleware('permission:View Students Groups', only: ['index']),
            new Middleware('permission:Create Students Groups', only: ['create', 'store']),
            new Middleware('permission:Edit Students Groups', only: ['edit', 'update']),
            new Middleware('permission:Delete Students Groups', only: ['destroy']),
        ];
    }

    public function __construct(StudentGroupInterface $studentGroupsRepository)
    {
        $this->groupsRepository = App::make('GroupsCrudRepository');
        $this->studentGroupsRepository = $studentGroupsRepository;
    }

    public function index(Request $request)
    {
        if ($request->ajax()) {
            if ($this->nestGroupsEnabled()) {
                $data = $this->nestGroupsListRows(
                    $request,
                    'groups/student-groups',
                    ['id', 'name', 'student_group_count', 'remain'],
                );

                return DataTables::of($data)
                    ->addColumn('actions', 'admin.pages.student-affairs.student-groups.partials.actions')
                    ->addIndexColumn()
                    ->rawColumns(['actions'])
                    ->make(true);
            }

            $data = $this->studentGroupsRepository->getAll();

            return DataTables::of($data)
                ->addColumn('actions', 'admin.pages.student-affairs.student-groups.partials.actions')
                ->addIndexColumn()
                ->rawColumns(['actions'])
                ->make(true);
        }

        return view('admin.pages.student-affairs.student-groups.index');
    }

    public function create(Request $request)
    {
        return view('admin.pages.student-affairs.student-groups.create');
    }

    public function store(StudentGroupRequest $request)
    {
        try {
            $validated = $request->validated();
            if ($this->nestGroupsEnabled()) {
                app(NestAdminApiClient::class)->post($request, 'groups/student-groups', [
                    'student_ids' => array_map(static fn ($id) => (string) $id, $validated['student_id']),
                    'group_id' => (string) $validated['group_id'],
                    'academic_year_id' => (string) $validated['academic_year_id'],
                ]);
                toastr()->success(__('Record successfully created.'));
            } else {
                $this->studentGroupsRepository->create($validated);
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
            return redirect()->route(auth()->getDefaultDriver().'.student-groups.create');
        } elseif ($request->save == 'close') {
            return redirect()->route(auth()->getDefaultDriver().'.student-groups.index');
        }

        return redirect()->route(auth()->getDefaultDriver().'.student-groups.edit', $request->group_id);
    }

    public function edit($id)
    {
        $group = $this->groupsRepository->findById($id);
        if ($group) {
            return view('admin.pages.student-affairs.student-groups.edit', compact('group'));
        }

        toastr()->error(__('Something went wrong.'));

        return redirect()->route(auth()->getDefaultDriver().'.student-groups.index');
    }

    public function update(StudentGroupRequest $request, $id)
    {
        try {
            $validated = $request->validated();
            if ($this->nestGroupsEnabled()) {
                app(NestAdminApiClient::class)->put($request, 'groups/student-groups/'.$id, [
                    'student_ids' => array_map(static fn ($sid) => (string) $sid, $validated['student_id']),
                    'academic_year_id' => (string) $validated['academic_year_id'],
                ]);
            } else {
                $this->studentGroupsRepository->update($validated);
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
            return redirect()->route(auth()->getDefaultDriver().'.student-groups.create');
        } elseif ($request->save == 'close') {
            return redirect()->route(auth()->getDefaultDriver().'.student-groups.index');
        }

        return redirect()->back();
    }

    public function destroy(Request $request, $id)
    {
        try {
            if ($this->nestGroupsEnabled()) {
                app(NestAdminApiClient::class)->delete($request, 'groups/student-groups/'.$id);
            } else {
                $group = $this->groupsRepository->findById($id);
                $this->studentGroupsRepository->delete($id, $group->academic_year_id);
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
