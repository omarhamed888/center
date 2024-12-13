<?php

namespace App\Rules;

use Closure;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Contracts\Validation\Rule;

class UniqueTimeSlots implements Rule
{
    private $timeSlots;

    public function __construct(array $timeSlots)
    {
        $this->timeSlots = $timeSlots;
    }

    /**
     * Run the validation rule.
     *
     * @param  \Closure(string, ?string=): \Illuminate\Translation\PotentiallyTranslatedString  $fail
     */
    public function validate(string $attribute, mixed $value, Closure $fail): void
    {
        
    }

    public function passes($attribute, $value)
    {
        $dayTimeSlots = [];

        foreach ($this->timeSlots as $slot) {
            $dayOfWeek = $slot['day_of_week'];
            $startTime = strtotime($slot['start_time']);
            $endTime = strtotime($slot['end_time']);

            if (!isset($dayTimeSlots[$dayOfWeek])) {
                $dayTimeSlots[$dayOfWeek] = [];
            }

            foreach ($dayTimeSlots[$dayOfWeek] as $existingSlot) {
                if ($startTime < $existingSlot['end_time'] && $endTime > $existingSlot['start_time']) {
                    return false;
                }
            }

            $dayTimeSlots[$dayOfWeek][] = [
                'start_time' => $startTime,
                'end_time' => $endTime,
            ];
        }

        return true;
    }

    public function message()
    {
        return __('Time slots for the same day must not overlap.');
    }
}
