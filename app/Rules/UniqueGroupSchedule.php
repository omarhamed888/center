<?php

namespace App\Rules;

use Illuminate\Contracts\Validation\Rule;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;

class UniqueGroupSchedule implements Rule
{
    private $groupId;
    private $subjectId;
    private $message;

    public function __construct($groupId, $subjectId)
    {
        $this->groupId = $groupId;
        $this->subjectId = $subjectId;
    }

    public function passes($attribute, $value)
    {
        foreach ($value as $key => $slot) {
            $scheduleId = $slot['schedule_id'] ?? null;
            $dayOfWeek = $slot['day_of_week'];
            $startTime = $slot['start_time'];
            $endTime = $slot['end_time'];

            $classroomConflict = DB::table('group_schedules')
                ->join('groups', 'groups.id', '=', 'group_schedules.group_id')
                ->where('groups.classroom_id', $this->getClassroomId())
                ->where('group_schedules.day_of_week', $dayOfWeek)
                ->where('groups.academic_year_id', $this->getGroupPeriodId())
                ->where(function ($query) use ($startTime, $endTime) {
                    $query->whereBetween('group_schedules.start_time', [$startTime, $endTime])
                        ->orWhereBetween('group_schedules.end_time', [$startTime, $endTime])
                        ->orWhere(function ($query) use ($startTime, $endTime) {
                            $query->where('group_schedules.start_time', '<=', $startTime)
                                ->where('group_schedules.end_time', '>=', $endTime);
                        });
                })
                ->when($scheduleId, function ($query) use ($scheduleId) {
                    $query->where('group_schedules.id', '!=', $scheduleId);
                })
                ->first();

            if ($classroomConflict) {
                Log::info('Classroom conflict detected:', [
                    'conflicting_schedule' => $classroomConflict,
                    'day_of_week' => $dayOfWeek,
                    'start_time' => $startTime,
                    'end_time' => $endTime,
                ]);

                $this->message = __('classroom_schedule_conflict', [
                    'day_of_week' => __(WEEK_DAYES[$dayOfWeek]),
                    'start_time' => $startTime,
                    'end_time' => $endTime,
                ]);
                return false;
            }

            $teacherConflict = DB::table('group_schedules')
                ->join('group_teacher_subjects', function ($join) {
                    $join->on('group_teacher_subjects.group_id', '=', 'group_schedules.group_id')
                        ->on('group_teacher_subjects.subject_id', '=', 'group_schedules.subject_id');
                })
                ->where('group_teacher_subjects.teacher_id', $this->getTeacherId())
                ->where('group_schedules.day_of_week', $dayOfWeek)
                ->where('group_teacher_subjects.academic_year_id', $this->getGroupPeriodId())
                ->where(function ($query) use ($startTime, $endTime) {
                    $query->whereBetween('group_schedules.start_time', [$startTime, $endTime])
                        ->orWhereBetween('group_schedules.end_time', [$startTime, $endTime])
                        ->orWhere(function ($query) use ($startTime, $endTime) {
                            $query->where('group_schedules.start_time', '<=', $startTime)
                                ->where('group_schedules.end_time', '>=', $endTime);
                        });
                })
                ->when($scheduleId, function ($query) use ($scheduleId) {
                    $query->where('group_schedules.id', '!=', $scheduleId);
                })
                ->first();

            if ($teacherConflict) {
                Log::info('Teacher conflict detected:', [
                    'conflicting_schedule' => $teacherConflict,
                    'day_of_week' => $dayOfWeek,
                    'start_time' => $startTime,
                    'end_time' => $endTime,
                ]);

                $this->message = __('teacher_schedule_conflict', [
                    'day_of_week' => __(WEEK_DAYES[$dayOfWeek]),
                    'start_time' => $startTime,
                    'end_time' => $endTime,
                ]);
                return false;
            }
        }

        return true;
    }

    public function message()
    {
        return $this->message ?? __('There is a scheduling conflict.');
    }

    private function getGroupPeriodId()
    {
        return DB::table('groups')->where('id', $this->groupId)->value('academic_year_id');
    }

    private function getTeacherId()
    {
        return DB::table('group_teacher_subjects')
            ->where('group_id', $this->groupId)
            ->where('subject_id', $this->subjectId)
            ->where('academic_year_id', $this->getGroupPeriodId())
            ->value('teacher_id');
    }

    private function getClassroomId()
    {
        return DB::table('groups')->where('id', $this->groupId)->value('classroom_id');
    }
}