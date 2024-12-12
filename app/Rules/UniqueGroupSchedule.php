<?php

namespace App\Rules;

use Closure;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Contracts\Validation\Rule;
use Illuminate\Support\Facades\DB;

class UniqueGroupSchedule implements Rule
{
    private $groupId;
    private $message;

    public function __construct($groupId, $time_slots)
    {
        $this->groupId = $groupId;
    }

    /**
     * Run the validation rule.
     *
     * @param  \Closure(string, ?string=): \Illuminate\Translation\PotentiallyTranslatedString  $fail
     */
    public function validate(string $attribute, mixed $value, Closure $fail): void
    {
        //
    }

    public function passes($attribute, $value)
    {
        foreach ($value as $slot) {
            $dayOfWeek = $slot['day_of_week'];
            $startTime = $slot['start_time'];
            $endTime = $slot['end_time'];

            $teacherConflict = DB::table('group_schedules')
                ->join('groups', 'groups.id', '=', 'group_schedules.group_id')
                ->where('groups.teacher_id', function () {
                    return DB::table('groups')->where('id', $this->groupId)->value('teacher_id');
                })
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
                ->exists();

            if ($teacherConflict) {
                $this->message = __('validation.teacher_schedule_conflict', [
                        'day' => __(WEEK_DAYES[$dayOfWeek]),
                        'start_time' => $startTime,
                        'end_time' => $endTime,
                    ]);
                return false;
            }

            $classroomConflict = DB::table('group_schedules')
                ->join('groups', 'groups.id', '=', 'group_schedules.group_id')
                ->where('groups.classroom_id', function () {
                    return DB::table('groups')->where('id', $this->groupId)->value('classroom_id');
                })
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
                ->exists();

            if ($classroomConflict) {
                $this->message = $this->message = __('validation.classroom_schedule_conflict', [
                        'day' => __(WEEK_DAYES[$dayOfWeek]),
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
}
