<?php

namespace App\Http\Controllers\Admin\StudentAffairs;

use App\Http\Requests\StudentAffairs\GroupSessionRequest;
use App\Http\Requests\StudentAffairs\StudentAttendanceRequest;
use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Illuminate\Http\RedirectResponse;
use App\RepositoryInterface\GroupSessionInterface;
use Illuminate\Routing\Controllers\HasMiddleware;
use Illuminate\Routing\Controllers\Middleware;
use Illuminate\Support\Facades\App;
use Illuminate\View\View;
use App\Models\Student;
use App\Models\DailyFollowUp;
use App\Http\Requests\StudentAffairs\DailyFollowUpRequest;
use DataTables;

class GroupSessionController extends Controller implements HasMiddleware
{
    protected $groupSessionRepository, $homeworkStatusRepository, $studentBehaviourRepository, $academicYearRepository;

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
    }

    /**
     * Display a listing of the resource.
     */
    public function index(Request $request)
    {
        try {
            if( $request->ajax() ) {
                \Log::info('Fetching sessions'); // Add this line
                $sessions = $this->groupSessionRepository->getAll();
                \Log::info('Sessions fetched', ['count' => count($sessions)]); // And this line
                return DataTables::of($sessions)
                    ->addColumn('actions', 'admin.pages.student-affairs.group-sessions.partials.actions')
                    ->rawColumns(['actions'])
                    ->make(true);
            }
            $groups = $this->groupSessionRepository->getGroupsWithStudents();
            return view('admin.pages.student-affairs.group-sessions.index', compact('groups'));
        } catch (\Exception $e) {
            \Log::error('Form error: '.$e->getMessage());
            return response()->json(['error' => $e->getMessage()], 500);
        }
    }

    /**
     * Store a newly created resource in storage.
     */
    public function store(GroupSessionRequest $request)
    {
        try {
            $recordId = $this->groupSessionRepository->create($request->validated());
            toastr()->success(__('Record successfully created.'));
            return redirect()->route(auth()->getDefaultDriver().'.group-sessions.show', $recordId);
        } catch (\Exception $e) {
            // dd($e);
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
            $this->groupSessionRepository->update($group_session, $request->validated());
            toastr()->success(__('Record successfully updated.'));
        } catch (\Exception $e) {
            toastr()->error(__('Something went wrong.'));
        }
        return redirect()->back();
    }

    /**
     * Remove the specified resource from storage.
     */
    public function destroy($id)
    {
        try {
            $this->groupSessionRepository->delete($id);
            toastr()->success(__('Record successfully deleted.'));
        } catch (\Exception $e) {
            // dd($e->getMessage());
            toastr()->error(__('Something went wrong.'));
        }
        return redirect()->back();
    }

    public function updateStudentAttendance(StudentAttendanceRequest $request, $session_id)
    {
        try {
            $this->groupSessionRepository->updateStudentAttendance($session_id, $request->validated());
            toastr()->success(__('Record successfully updated.'));
        } catch (\Exception $e) {
            // dd($e->getMessage());
            toastr()->error(__('Something went wrong.'));
        }
        if ($request->save == 'close')
            return redirect()->route(auth()->getDefaultDriver().'.group-sessions.index');
        return redirect()->route(auth()->getDefaultDriver().'.group-sessions.show', $session_id);
    }

    public function dailyFollowUp($id)
    {
        $session = $this->groupSessionRepository->findById($id);
        $homeworkStatus = $this->homeworkStatusRepository->getActiveRecords();
        $studentBehaviours = $this->studentBehaviourRepository->getActiveRecords();

        if ($session) {
            return view('admin.pages.student-affairs.group-sessions.daily-follow-up', compact('session', 'homeworkStatus', 'studentBehaviours'));
        } else {
            toastr()->error(__('Something went wrong.'));
            return redirect()->route('admin.group-sessions.index');
        }
    }

    public function updateDailyFollowUp(DailyFollowUpRequest $request, $session_id)
    {
        try {
            $this->groupSessionRepository->updateDailyFollowUp($session_id, $request->validated());
            toastr()->success(__('Record successfully updated.'));
        } catch (\Exception $e) {
            // dd($e->getMessage());
            toastr()->error(__('Something went wrong.'));
        }
        if ($request->save == 'close')
            return redirect()->route(auth()->getDefaultDriver().'.group-sessions.index');
        return redirect()->route('admin.group-sessions.dailyFollowUp', $session_id);
    }
}
