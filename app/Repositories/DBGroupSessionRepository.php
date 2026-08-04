<?php

namespace App\Repositories;
use App\RepositoryInterface\GroupSessionInterface;
use Illuminate\Support\Facades\App;
use App\Models\GroupSession;
use App\Models\Group;
use App\Models\Subject;
use App\Models\DailyFollowUp;
use App\Models\StudentAttendance;
use Carbon\Carbon;
use DataTables;

class DBGroupSessionRepository implements GroupSessionInterface
{

    public function getGroupsWithStudents()
    {
        return Group::withTranslation()
            ->when(auth()->getDefaultDriver() === 'teacher', function ($query) {
                $query->whereHas('groupTeacherSubjects', function ($assignmentQuery) {
                    $assignmentQuery->where('teacher_id', auth('teacher')->id());
                });
            })
            ->when(auth()->getDefaultDriver() === 'student', function ($query) {
                $query->whereHas('student_group', function ($enrollmentQuery) {
                    $enrollmentQuery->where('student_id', auth('student')->id());
                });
            })
            ->whereHas('student_group', function ($query) {
                $query->whereColumn('student_groups.academic_year_id', 'groups.academic_year_id');
            })
            ->whereHas('group_schedule')
            ->with([
                'group_schedule',
                'classroom' => function ($query) {
                    $query->withTranslation();
                },
                'study_class' => function ($query) {
                    $query->withTranslation();
                }
            ])->get();
    }

    public function getAll()
    {
        return GroupSession::whereHas('group', function ($query) {
                $query->whereColumn('group_sessions.academic_year_id', 'groups.academic_year_id');
            })
            ->with([
                'group' => function ($query) {
                    $query->withTranslation();
                },
                'teacher',
                'subject',
                'daily_follow_up',
                'students',
                'student_attendance',
                'academic_year'=> function ($query) {
                    $query->withTranslation();
                },
            ])
            ->get();
    }

    public function create(array $request)
    {
        $group = Group::where('id', $request['group_id'])
            ->when(auth()->getDefaultDriver() === 'teacher', function ($query) use ($request) {
                $query->whereHas('groupTeacherSubjects', function ($assignmentQuery) use ($request) {
                    $assignmentQuery
                        ->where('teacher_id', auth('teacher')->id())
                        ->where('subject_id', $request['subject_id']);
                });
            })
            ->with('student_group')->first();
        abort_if(! $group, 404);
        $subject = Subject::find($request['subject_id']);

        $groupTeacherSubject = \DB::table('group_teacher_subjects')
            ->where('group_id', $request['group_id'])
            ->where('subject_id', $request['subject_id'])
            ->where('academic_year_id', getCurrentAcademicYear())
            ->when(auth()->getDefaultDriver() === 'teacher', function ($query) {
                $query->where('teacher_id', auth('teacher')->id());
            })
            ->firstOrFail();

        $now = Carbon::now();
        $currentTime = $now->format('H:i:s');
        $currentDate = $now->format('Y-m-d');
        $date = $request['start_date']??$currentDate;
        $time = $request['start_time']?$request['start_time'].':00':$currentTime;
        $dateTime = $date.' '.$time;
        $session = GroupSession::create([
            'group_id' => $group->id,
            'teacher_id' => $groupTeacherSubject->teacher_id,
            'subject_id' => $request['subject_id'],
            'academic_year_id' => $group->academic_year_id,
            'session_date' => $dateTime,
        ]);
        $studentIds = $group->student_group()
            ->where('student_groups.academic_year_id', $group->academic_year_id)
            ->pluck('student_id')
            ->toArray();
        $data = array_map(function ($studentId) use ($session) {
                return [
                    'group_session_id' => $session->id,
                    'student_id' => $studentId,
                    'active' => 1,
                ];
            }, $studentIds);
        StudentAttendance::insert($data);

        $data = array_map(function ($studentId) use ($session) {
            return [
                'group_session_id' => $session->id,
                'student_id' => $studentId,
                'homework_status_id' => 1,
                'student_behavior_id' => 1,
                'daily_study_id' => 1,
                'academic_year_id' => $session->academic_year_id,
            ];
        }, $studentIds);

        DailyFollowUp::insert($data);
        return $session->id;
    }

    public function findById($id)
    {
        return GroupSession::where('id', $id)
            ->with([
                'group'=> function ($query) {
                    $query->withTranslation();
                },
                'student_attendance',
                'academic_year'=> function ($query) {
                    $query->withTranslation();
                },
            ])
            ->firstOrFail();
    }

    public function update(int $id, array $request)
    {
        $session = $this->findById($id);
        $now = Carbon::now();
        $currentTime = $now->format('H:i:s');
        $currentDate = $now->format('Y-m-d');
        $date = $request['start_date']??$currentDate;
        $time = $request['start_time']?$request['start_time'].':00':$currentTime;
        $dateTime = $date.' '.$time;
        $session->session_date = $dateTime;
        return $session->save();
    }

    public function delete(int $id)
    {
        $data = $this->findById($id);
        return $data->delete();
    }

    public function updateStudentAttendance(int $id, array $request)
    {
        $session = $this->findById($id);

        if (isset($request['student_id'])) {
            StudentAttendance::where('group_session_id', $session->id)
                ->whereIn('student_id', $request['student_id'])
                ->update(['active' => 1]);

            StudentAttendance::where('group_session_id', $session->id)
                ->whereNotIn('student_id', $request['student_id'])
                ->update(['active' => 0]);
        }
        return true;
    }

    public function updateDailyFollowUp(int $session_id, array $request)
    {
        $session = $this->findById($session_id);
        $academic_year_id = $session->group->academic_year_id;

        foreach ($request['student_ids'] as $studentId) {
            DailyFollowUp::updateOrCreate(
                [
                    'group_session_id' => $session_id,
                    'student_id' => $studentId,
                ],
                [
                    'homework_status_id' => $request['homework_status_ids'][$studentId] ?? null,
                    'student_behavior_id' => $request['student_behavior_ids'][$studentId] ?? null,
                    'daily_study_id' => $request['daily_study_ids'][$studentId] ?? null,
                    'academic_year_id' => $academic_year_id,
                    'note' => $request['notes'][$studentId] ?? null,
                ]
            );
        }
        return true;
    }

    public function getDataTableData(\Illuminate\Http\Request $request)
    {
        $query = GroupSession::query()
            ->whereHas('group', function ($query) {
                $query->whereColumn('group_sessions.academic_year_id', 'groups.academic_year_id');
            })
            ->with([
                'group' => function ($query) {
                    $query->withTranslation();
                },
                'teacher',
                'subject',
                'daily_follow_up',
                'students',
                'student_attendance',
                'academic_year' => function ($query) {
                    $query->withTranslation();
                },
            ]);

        return DataTables::eloquent($query)
            ->addColumn('session_date', function ($session) {
                return $session->session_date ? Carbon::parse($session->session_date)->format('Y-m-d H:i') : 'N/A';
            })
            ->addColumn('group_name', function ($session) {
                return $session->group->name ?? 'N/A';
            })
            ->addColumn('teacher_name', function ($session) {
                return $session->teacher->name ?? 'N/A';
            })
            ->addColumn('subject_name', function ($session) {
                return $session->subject->name ?? 'N/A';
            })
            ->addColumn('actions', function ($session) {
                return view('admin.pages.student-affairs.group-sessions.partials.actions', compact('session'))->render();
            })
            ->filter(function ($query) use ($request) {
                if ($request->has('search') && !empty($request->search['value'])) {
                    $search = $request->search['value'];
                    $query->where(function ($q) use ($search) {
                        $q->whereHas('group', function ($q) use ($search) {
                            $q->whereTranslationLike('name', "%{$search}%");
                        })
                        ->orWhereHas('teacher', function ($q) use ($search) {
                            $q->where('name', 'like', "%{$search}%");
                        })
                        ->orWhereHas('subject', function ($q) use ($search) {
                            $q->where('name', 'like', "%{$search}%");
                        });
                    });
                }
            })
            ->rawColumns(['actions'])
            ->toJson();
    }
}
