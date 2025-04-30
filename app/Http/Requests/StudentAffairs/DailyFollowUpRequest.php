<?php

namespace App\Http\Requests\StudentAffairs;

use Illuminate\Foundation\Http\FormRequest;

class DailyFollowUpRequest extends FormRequest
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
        return [
            'student_ids.*'          => 'exists:students,id',
            'homework_status_ids'    => 'required|array',
            'homework_status_ids.*'  => 'exists:homework_statuses,id',
            'student_behavior_ids'   => 'required|array',
            'student_behavior_ids.*' => 'exists:student_behaviors,id',
            'daily_study_ids'        => 'required|array',
            'daily_study_ids.*'      => 'exists:daily_studys,id',
            'notes'                  => 'nullable|array',
            'notes.*'                => 'nullable|string',
        ];
    }
}
