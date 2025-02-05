<?php

namespace App\Http\Requests\StudentAffairs;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class GroupRequest extends FormRequest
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
                'name'            => 'required|string',
                'academic_year_id'=> 'required|exists:academic_years,id',
                'study_class_id'  => 'required|exists:study_classes,id',
                'subject_ids'     => 'required|array',
                'subject_ids.*'   => 'exists:subjects,id',
                'teacher_ids'     => 'required|array',
                'teacher_ids.*'   => 'exists:teachers,id',
                'classroom_id'    => 'required|exists:classrooms,id',
                'payment_student' => 'required|numeric|gt:0',
                'student_number'  => 'required|integer|gt:0'
            ];
        } else {
            return [
                'locale'  => [
                    'nullable',
                    'string',
                    Rule::in(config()->get('translatable.locales')),
                    'exists:languages,code'
                ],
                'name'    => [
                    'required',
                    'string',
                    Rule::unique('group_translations')->ignore($this->group, 'group_id'),
                ],
                'academic_year_id'=> 'required|exists:academic_years,id',
                'study_class_id'  => 'required|exists:study_classes,id',
                'subject_ids'     => 'required|array',
                'subject_ids.*'   => 'exists:subjects,id',
                'teacher_ids'     => 'required|array',
                'teacher_ids.*'   => 'exists:teachers,id',
                'classroom_id'    => 'required|exists:classrooms,id',
                'payment_student' => 'required|numeric|gt:0',
                'student_number'  => 'required|integer|gt:0',
            ];
        }
    }
}