<?php

namespace App\Http\Requests\Settings;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class SubjectRequest extends FormRequest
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
                'name'      => 'required|string|unique:subject_translations,name',
                'department_id' => 'nullable|exists:departments,id',
                'teacher_id' => 'required|exists:teachers,id',
                'payment_teacher' => 'nullable|numeric',//|gt:0
            ];
        } else {
            return [
                'locale'    => [
                    'required',
                    'string',
                    Rule::in(config()->get('translatable.locales')),
                    'exists:languages,code',
                ],
                'name'      => [
                    'required',
                    'string',
                    Rule::unique('subject_translations')->ignore($this->subject, 'subject_id'),
                ],
                'department_id' => 'nullable|exists:departments,id',
                'teacher_id' => 'required|exists:teachers,id',
                'payment_teacher' => 'nullable|numeric',//|gt:0
            ];
        }
    }
}
