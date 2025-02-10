<?php

namespace App\Http\Requests\Settings;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class ExamEnrollmentGradesRequest extends FormRequest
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
                'exam_id'          => 'required|numeric|exists:exam_enrollments,id',
                'final_grade'       => 'required|integer',
                'grading_type'      => ['required', 'string', Rule::in(['percentage', 'absolute'])],
                'grade_ids'         => 'required|array',
                'grade_ids.*'       => 'required|numeric|exists:grade_settings,id',
                'min_value'         => 'required|array', 
                'min_value.*'       => 'required|numeric|distinct',
                'max_value'         => 'required|array', 
                'max_value.*'       => 'required|numeric|distinct',
            ];
        } else {
            return [
                'exam_id'          => 'required|numeric|exists:exam_enrollments,id',
                'final_grade'      => 'required|integer',
                'grading_type'     => ['required', 'string', Rule::in(['percentage', 'absolute'])],
                'grade_ids'        => 'required|array',
                'grade_ids.*'      => 'required|numeric|exists:grade_settings,id',
                'min_value'        => 'required|array',
                'min_value.*'      => 'required|numeric|distinct',
                'max_value'        => 'required|array',
                'max_value.*'      => 'required|numeric|distinct',
            ];
        }
    }
}