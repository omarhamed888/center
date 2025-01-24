<?php

namespace App\Http\Requests\Teacher;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rules\Password;
use Illuminate\Validation\Rule;
use Modules\AdminRoleAuthModule\Models\Admin;
use App\Models\Student;
use App\Models\Teacher;

class TeacherRequest extends FormRequest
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
            $rules = [
                'name'        => 'required|string',
                'user_name'   => [
                    'required',
                    'string',
                    'unique:teachers',
                    function ($attribute, $value, $fail) {
                        if (
                            Admin::where('user_name', $value)->exists() ||
                            Student::where('user_name', $value)->exists()
                        )
                            $fail(__("The $attribute already exists."));
                    }
                ],
                'phone'       => [
                    'required',
                    'numeric',
                    'regex:/^01?\d{9}$/',
                    'digits:11',
                    'unique:teachers',
                    function ($attribute, $value, $fail) {
                        if (
                            Admin::where('phone', $value)->exists() ||
                            Student::where('phone', $value)->orWhere('whatsapp', $value)->exists() ||
                            Teacher::where('whatsapp', $value)->exists()
                        )
                            $fail(__("The $attribute already exists."));
                    }
                ],
                'whatsapp'    => [
                    'required',
                    'numeric',
                    'regex:/^01?\d{9}$/',
                    'digits:11',
                    'unique:teachers',
                    function ($attribute, $value, $fail) {
                        if (
                            Admin::where('phone', $value)->exists() ||
                            Student::where('phone', $value)->orWhere('whatsapp', $value)->exists() ||
                            Teacher::where('phone', $value)->exists()
                        )
                            $fail(__("The $attribute already exists."));
                    }
                ],
                'national_id' => 'nullable|numeric|digits:14|unique:teachers',
                'email'       => 'nullable|email|unique:teachers',
                'password'    => ['required','string','confirmed',Password::defaults()],
                'role'        => 'required|string|min:1',
                'image'       => 'nullable|file|image',
                'address'     => 'nullable|string',
                'notes'       => 'nullable|string',
                'salary'      => 'nullable|numeric',
                'employment_type' => 'required|in:full_time,part_time',
            ];
        } else {
            $rules = [
                'name'        => 'required|string',
                'user_name'   => [
                    'required',
                    'string',
                    Rule::unique('teachers')->ignore($this->teacher),
                    function ($attribute, $value, $fail) {
                        if (
                            Admin::where('user_name', $value)->exists() ||
                            Student::where('user_name', $value)->exists()
                        )
                            $fail(__("The $attribute already exists."));
                    }
                ],
                'phone'       => [
                    'required', 
                    'numeric', 
                    'regex:/^01?\d{9}$/', 
                    'digits:11', 
                    Rule::unique('teachers')->ignore($this->teacher),
                    function ($attribute, $value, $fail) {
                        if (
                            Admin::where('phone', $value)->exists() ||
                            Student::where('phone', $value)->orWhere('whatsapp', $value)->exists() ||
                            Teacher::where('whatsapp', $value)->where('id', '!=', $this->teacher)->exists()
                        )
                            $fail(__("The $attribute already exists."));
                    }
                ],
                'whatsapp'    => [
                    'required', 
                    'numeric', 
                    'regex:/^01?\d{9}$/', 
                    'digits:11', 
                    Rule::unique('teachers')->ignore($this->teacher),
                    function ($attribute, $value, $fail) {
                        if (
                            Admin::where('phone', $value)->exists() ||
                            Student::where('phone', $value)->orWhere('whatsapp', $value)->exists() ||
                            Teacher::where('phone', $value)->where('id', '!=', $this->teacher)->exists()
                        )
                            $fail(__("The $attribute already exists."));
                    }
                ],
                'national_id' => [
                    'nullable', 
                    'numeric', 
                    'digits:14', 
                    Rule::unique('teachers')->ignore($this->teacher)
                ],
                'email'       => ['nullable', 'email', Rule::unique('teachers')->ignore($this->teacher)],
                'password'    => ['nullable','string','confirmed',Password::defaults()],
                'role'        => 'required|string|min:1',
                'image'       => 'nullable|file|image',
                'address'     => 'nullable|string',
                'notes'       => 'nullable|string',
                'salary'      => 'nullable|numeric',
                'employment_type' => 'required|in:full_time,part_time',
            ];
        }
        return $rules;
    }
}
