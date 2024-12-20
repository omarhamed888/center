<?php

namespace App\Http\Requests\StudentAffairs;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use App\Models\StudentGroup;
use Illuminate\Support\Facades\Route;

class StudentGroupRequest extends FormRequest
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
                'student_id' => 'required|array',
                'student_id.*' => [
                    'exists:students,id',
                    Rule::unique('student_groups', 'student_id')
                        ->where(function ($query) {
                            return $query->where('group_id', $this->group_id);
                        }),
                ],
                'group_id' => 'required|exists:groups,id',
                'academic_year_id' => 'required|exists:academic_years,id',
            ];
        } else {
            $rules = [
                'student_id' => 'required|array',
                'student_id.*' => [
                    'exists:students,id',
                    Rule::unique('student_groups', 'student_id')
                        ->where(function ($query) {
                            return $query->where('group_id', $this->group_id);
                        })
                        ->ignore($this->route('id'), 'group_id'),
                ],
                'group_id' => 'required|exists:groups,id',
                'academic_year_id' => 'required|exists:academic_years,id',
            ];

            foreach ($this->student_id as $index => $studentId) {
                $rules["student_id.$index"][] = Rule::unique('student_groups', 'student_id')
                    ->where(function ($query) {
                        return $query->where('group_id', $this->group_id);
                    })
                    ->ignore($studentId, 'student_id');
            }

            return $rules;
        }
    }
}
