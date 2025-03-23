<?php

namespace App\Http\Requests\StudentAffairs;

use Illuminate\Foundation\Http\FormRequest;

class ExamEnrollmentRequest extends FormRequest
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
                'name'              => 'required|string',
                'image'              => 'nullable|file|mimes:jpeg,png,jpg,pdf,doc,docx',
                'test_date'         => 'nullable|date_format:Y-m-d',
                'group_id'          => 'required|exists:groups,id',
                'subject_id'        => 'required|exists:subjects,id',
            ];
        } else {
            return [
                'name'              => 'required|string',
                'image'              => 'nullable|file|mimes:jpeg,png,jpg,pdf,doc,docx',
                'test_date'         => 'nullable|date_format:Y-m-d',
                'group_id'          => 'required|exists:groups,id',
                'subject_id'        => 'required|exists:subjects,id',
            ];
        }
    }
}