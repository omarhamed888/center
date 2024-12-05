<?php

namespace App\Http\Requests;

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
                'study_class_id'  => 'required|exists:study_classes,id',
                'subject_id'      => 'required|exists:subjects,id',
                'teacher_id'      => 'required|exists:teachers,id',
                'classroom_id'    => 'required|exists:classrooms,id',
                'payment_teacher' => 'required|decimal',
                'payment_student' => 'required|decimal',
                'student_number'  => 'required|integer',
                'session_number'  => 'nullable|integer',
            ];
        } else {
            return [
                'locale'  => [
                    'required',
                    'string',
                    Rule::in(config()->get('translatable.locales')),
                    'exists:languages,code'
                ],
                'name'    =>
                [
                    'required',
                    'string',
                    Rule::unique('group_translations')->ignore($this->group, 'group_id'),
                ],
                'study_class_id'  => 'required|exists:study_classes,id',
                'subject_id'      => 'required|exists:subjects,id',
                'teacher_id'      => 'required|exists:teachers,id',
                'classroom_id'    => 'required|exists:classrooms,id',
                'payment_teacher' => 'required|decimal',
                'payment_student' => 'required|decimal',
                'student_number'  => 'required|integer',
                'session_number'  => 'nullable|integer',
            ];
        }
    }
}
