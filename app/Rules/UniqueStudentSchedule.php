<?php

namespace App\Rules;

use Closure;
use App\Models\GroupSchedule;
use App\Models\StudentGroup;
use Illuminate\Contracts\Validation\Rule;
use Illuminate\Contracts\Validation\ValidationRule;
use DB;

class UniqueStudentSchedule implements Rule
{
    private $studentId;
    private $groupId;
    private $message;

    public function __construct($studentId, $groupId)
    {
        $this->studentId = $studentId;
        $this->groupId = $groupId;
    }

    public function passes($attribute, $value)
    {
        $currentPeriodId = DB::table('groups')
            ->where('id', $this->groupId)
            ->value('academic_year_id');

        $conflict = DB::table('group_schedules as new_schedules')
            ->where('new_schedules.group_id', $this->groupId)
            ->whereExists(function ($query) use ( $currentPeriodId) {
                $query->from('group_schedules as existing_schedules')
                    ->join('student_groups', 'student_groups.group_id', '=', 'existing_schedules.group_id')
                    ->where('student_groups.student_id', $this->studentId)
                    ->where('student_groups.academic_year_id', $currentPeriodId)
                    ->whereColumn('new_schedules.day_of_week', '=', 'existing_schedules.day_of_week')
                    ->where(function ($timeQuery) {
                        $timeQuery
                            ->whereBetween('new_schedules.start_time', ['existing_schedules.start_time', 'existing_schedules.end_time'])
                            ->orWhereBetween('new_schedules.end_time', ['existing_schedules.start_time', 'existing_schedules.end_time'])
                            ->orWhere(function ($subQuery) {
                                $subQuery
                                    ->whereColumn('new_schedules.start_time', '<=', 'existing_schedules.start_time')
                                    ->whereColumn('new_schedules.end_time', '>=', 'existing_schedules.end_time');
                            })
                            ->orWhere(function ($subQuery) {
                                $subQuery
                                    ->whereColumn('existing_schedules.start_time', '<=', 'new_schedules.start_time')
                                    ->whereColumn('existing_schedules.end_time', '>=', 'new_schedules.end_time');
                            });
                    });
            })
            ->exists();

        if ($conflict) {
            $this->message = __('The student is already registered in a group with a conflicting schedule.');
            return false;
        }

        return true;
    }

    public function message()
    {
        return $this->message ?: __('The student has a scheduling conflict within the same period.');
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
}
