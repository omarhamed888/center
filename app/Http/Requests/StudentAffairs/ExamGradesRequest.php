<?php

namespace App\Http\Requests\StudentAffairs;

use Illuminate\Foundation\Http\FormRequest;

class ExamGradesRequest extends FormRequest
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
                'test_id' => 'required|exists:exam_enrollments,id',
                'academic_year_id' => 'required|exists:academic_years,id',
                'student_ids' => 'required|array',
                'student_ids.*' => 'exists:students,id',
                'grades' => 'nullable|array',
                'grades.*' => 'nullable|numeric|min:0',
                'attend' => 'nullable|array',
                'attend.*' => 'nullable|boolean',
            ];
        } else {
            return [
                'test_id' => 'required|exists:exam_enrollments,id',
                'academic_year_id' => 'required|exists:academic_years,id',
                'student_ids' => 'required|array',
                'student_ids.*' => 'exists:students,id',
                'grades' => 'nullable|array',
                'grades.*' => 'nullable|numeric|min:0',
                'attend' => 'nullable|array',
                'attend.*' => 'nullable|boolean',
            ];
        }
    }
}
