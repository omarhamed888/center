<?php

namespace App\Http\Requests\StudentAffairs;

use Illuminate\Foundation\Http\FormRequest;

class GroupSessionRequest extends FormRequest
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
                'group_id'   => 'required|numeric|exists:groups,id',
                'start_date' => 'nullable|date',
                'start_time' => 'nullable|date_format:H:i',
                'subject_id'   => 'required|exists:subjects,id',
            ];
        } else {
            return [
                'group_id'   => 'required|numeric|exists:groups,id',
                'start_date' => 'nullable|date',
                'start_time' => 'nullable|date_format:H:i'
            ];
        }
    }
}
