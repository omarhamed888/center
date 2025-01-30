<?php

namespace App\Http\Requests\StudentAffairs;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use App\Rules\UniqueTimeSlots;
use App\Rules\UniqueGroupSchedule;

class GroupScheduleRequest extends FormRequest
{
    /**
     * Determine if the user is authorized to make this request.
     */
    public function authorize(): bool
    {
        return true;
    }

    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, \Illuminate\Contracts\Validation\ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        if ($this->getMethod() == 'POST') {
            return [
                'group_id'     => 'required|numeric|exists:groups,id',
                'subject_id'   => 'required|numeric|exists:subjects,id',
                'time_slots'   => [
                    'required', 
                    'array', 
                    new UniqueTimeSlots($this->time_slots),
                    new UniqueGroupSchedule($this->group_id, $this->subject_id)
                ],
                'time_slots.*.day_of_week' => 'required|integer|min:0|max:6',
                'time_slots.*.start_time'  => 'required|date_format:H:i',
                'time_slots.*.end_time'    => 'required|date_format:H:i|after:time_slots.*.start_time',
            ];
        } else {
            return [
                'group_id'     => 'required|numeric|exists:groups,id',
                'subject_id'   => 'required|numeric|exists:subjects,id',
                'time_slots'   => [
                    'required', 
                    'array', 
                    new UniqueTimeSlots($this->time_slots),
                    new UniqueGroupSchedule($this->group_id, $this->time_slots)
                ],
                'time_slots.*.day_of_week' => 'required|integer|min:0|max:6',
                'time_slots.*.start_time'  => 'required|date_format:H:i',
                'time_slots.*.end_time'    => 'required|date_format:H:i|after:time_slots.*.start_time',
            ];
        }
    }
}
