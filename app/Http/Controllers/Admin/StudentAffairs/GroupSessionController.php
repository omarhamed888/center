<?php

namespace App\Http\Controllers\Admin\StudentAffairs;

use App\Authorization\Exceptions\NestAuthorizationSessionRejected;
use App\Http\Controllers\Controller;
use App\Http\Requests\StudentAffairs\DailyFollowUpRequest;
use App\Http\Requests\StudentAffairs\GroupSessionRequest;
use App\Http\Requests\StudentAffairs\StudentAttendanceRequest;
use App\NestApi\NestAdminApiClient;
use App\NestApi\NestGroupsAdminBridge;
use App\RepositoryInterface\GroupSessionInterface;
use DataTables;
use Illuminate\Http\Request;
use Illuminate\Routing\Controllers\HasMiddleware;
use Illuminate\Routing\Controllers\Middleware;
use Illuminate\Support\Facades\App;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;

class GroupSessionController extends Controller implements HasMiddleware
{
    use NestGroupsAdminBridge;

    protected $groupSessionRepository, $homeworkStatusRepository, $studentBehaviourRepository, $academicYearRepository, $dailyStudysRepository;

    public static function middleware(): array
    {
        return [
            new Middleware('permission:View Group Sessions', only: ['index']),
            new Middleware('permission:Create Group Sessions', only: ['store']),
            new Middleware('permission:Edit Group Sessions', only: ['edit', 'update']),
            new Middleware('permission:Delete Group Sessions', only: ['destroy']),
            new Middleware('permission:Edit Students Attendance', only: ['show', 'updateStudentAttendance']),
            new Middleware('permission:Edit Students Attendance', only: ['show', 'updateStudentAttendance', 'updateDailyFollowUp']),
        ];
    }

    public function __construct(GroupSessionInterface $groupSessionRepository)
    {
        $this->groupSessionRepository = $groupSessionRepository;
        $this->homeworkStatusRepository = App::make('HomeworkStatusCrudRepository');
        $this->studentBehaviourRepository = App::make('StudentBehaviorsCrudRepository');
        $this->academicYearRepository = App::make('AcademicYearCrudRepository');
        $this->dailyStudysRepository = App::make('DailyStudysCrudRepository');
    }

    /**
     * Display a listing of the resource.
     */
    public function index(Request $request)
    {
        if ($request->ajax()) {
            if ($this->nestGroupsEnabled()) {
                $sessions = $this->nestGroupSessionListRows($request);

                return DataTables::of($sessions)
                    ->addColumn('actions', function ($session) {
                        return view('admin.pages.student-affairs.group-sessions.partials.actions', compact('session'))->render();
                    })
                    ->rawColumns(['actions'])
                    ->make(true);
            }

            return $this->groupSessionRepository->getDataTableData($request);
        }

        $groups = $this->groupSessionRepository->getGroupsWithStudents();

        return view('admin.pages.student-affairs.group-sessions.index', compact('groups'));
    }

    /**
     * Store a newly created resource in storage.
     */
    public function store(GroupSessionRequest $request)
    {
        try {
            if ($this->nestGroupsEnabled()) {
                $created = app(NestAdminApiClient::class)->post(
                    $request,
                    'groups/group-sessions',
                    $this->nestGroupSessionMutationBody($request->validated()),
                );
                $recordId = $created['id'] ?? null;
                toastr()->success(__('Record successfully created.'));

                return redirect()->route(auth()->getDefaultDriver().'.group-sessions.show', $recordId);
            }

            $recordId = $this->groupSessionRepository->create($request->validated());
            toastr()->success(__('Record successfully created.'));

            return redirect()->route(auth()->getDefaultDriver().'.group-sessions.show', $recordId);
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
     * Display the specified resource.
     */
    public function show($id)
    {
        $session = $this->groupSessionRepository->findById($id);

        if ($session) {
            $session->load(['student_attendance' => function ($query) {
                $query->join('students', 'student_attendances.student_id', '=', 'students.id')
                    ->orderBy('students.name', 'asc')
                    ->select('student_attendances.*');
            }]);

            return view('admin.pages.student-affairs.group-sessions.show', compact('session'));
        }

        toastr()->error(__('Something went wrong.'));

        return redirect()->route(auth()->getDefaultDriver().'.group-sessions.index');
    }

    /**
     * Update the specified resource in storage.
     */
    public function update(GroupSessionRequest $request, $group_session)
    {
        try {
            if ($this->nestGroupsEnabled()) {
                app(NestAdminApiClient::class)->put(
                    $request,
                    'groups/group-sessions/'.$group_session,
                    $this->nestGroupSessionMutationBody($request->validated()),
                );
            } else {
                $this->groupSessionRepository->update($group_session, $request->validated());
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
    public function destroy(Request $request, $id)
    {
        try {
            if ($this->nestGroupsEnabled()) {
                app(NestAdminApiClient::class)->delete($request, 'groups/group-sessions/'.$id);
            } else {
                $this->groupSessionRepository->delete($id);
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

    public function updateStudentAttendance(StudentAttendanceRequest $request, $session_id)
    {
        try {
            if ($this->nestGroupsEnabled()) {
                app(NestAdminApiClient::class)->put(
                    $request,
                    'groups/group-sessions/'.$session_id.'/attendance',
                    $this->nestAttendanceMutationBody($request->validated()),
                );
            } else {
                $this->groupSessionRepository->updateStudentAttendance($session_id, $request->validated());
            }
            toastr()->success(__('Record successfully updated.'));
        } catch (NestAuthorizationSessionRejected) {
            abort(401, 'Unauthenticated.');
        } catch (HttpExceptionInterface $e) {
            throw $e;
        } catch (\Exception $e) {
            toastr()->error(__('Something went wrong.'));
        }
        if ($request->save == 'close') {
            return redirect()->route(auth()->getDefaultDriver().'.group-sessions.index');
        }

        return redirect()->route(auth()->getDefaultDriver().'.group-sessions.show', $session_id);
    }

    public function dailyFollowUp($id)
    {
        $session = $this->groupSessionRepository->findById($id);
        $homeworkStatus = $this->homeworkStatusRepository->getActiveRecords();
        $studentBehaviours = $this->studentBehaviourRepository->getActiveRecords();
        $dailyStudies = $this->dailyStudysRepository->getActiveRecords();

        if ($session) {
            return view('admin.pages.student-affairs.group-sessions.daily-follow-up', compact('session', 'homeworkStatus', 'studentBehaviours', 'dailyStudies'));
        } else {
            toastr()->error(__('Something went wrong.'));

            return redirect()->route('admin.group-sessions.index');
        }
    }

    public function updateDailyFollowUp(DailyFollowUpRequest $request, $session_id)
    {
        try {
            if ($this->nestGroupsEnabled()) {
                app(NestAdminApiClient::class)->put(
                    $request,
                    'groups/group-sessions/'.$session_id.'/daily-follow-up',
                    $this->nestDailyFollowUpMutationBody($request->validated(), $request->all()),
                );
            } else {
                $this->groupSessionRepository->updateDailyFollowUp($session_id, $request->validated());
            }
            toastr()->success(__('Record successfully updated.'));
        } catch (NestAuthorizationSessionRejected) {
            abort(401, 'Unauthenticated.');
        } catch (HttpExceptionInterface $e) {
            throw $e;
        } catch (\Exception $e) {
            toastr()->error(__('Something went wrong.'));
        }
        if ($request->save == 'close') {
            return redirect()->route(auth()->getDefaultDriver().'.group-sessions.index');
        }

        return redirect()->route('admin.group-sessions.dailyFollowUp', $session_id);
    }
}
