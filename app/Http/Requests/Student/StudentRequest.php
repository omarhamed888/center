<?php

namespace App\Http\Requests\Student;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rules\Password;
use Illuminate\Validation\Rule;
use Modules\AdminRoleAuthModule\Models\Admin;
use App\Models\Student;
use App\Models\Teacher;

class StudentRequest extends FormRequest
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
                /*'user_name'   => [
                    'nullable',
                    'string',
                    'unique:students',
                    function ($attribute, $value, $fail) {
                        if (
                            Admin::where('user_name', $value)->exists() ||
                            Teacher::where('user_name', $value)->exists()
                        )
                            $fail(__("The $attribute already exists."));
                    }
                ],*/
                'phone'       => [
                    'required',
                    'numeric',
                    'regex:/^01?\d{9}$/',
                    'digits:11',
                    // 'unique:students',
                    // function ($attribute, $value, $fail) {
                    //     if (
                    //         Admin::where('phone', $value)->exists() ||
                    //         Teacher::where('phone', $value)->orWhere('whatsapp', $value)->exists() ||
                    //         Student::where('whatsapp', $value)->exists()
                    //     )
                    //         $fail(__("The $attribute already exists."));
                    // }
                ],
                'whatsapp'    => [
                    'required',
                    'numeric',
                    'regex:/^01?\d{9}$/',
                    'digits:11',
                    // 'unique:students',
                    // function ($attribute, $value, $fail) {
                    //     if (
                    //         Admin::where('phone', $value)->exists() ||
                    //         Teacher::where('phone', $value)->orWhere('whatsapp', $value)->exists() ||
                    //         Student::where('phone', $value)->exists()
                    //     )
                    //         $fail(__("The $attribute already exists."));
                    // }
                ],
                'national_id' => 'nullable|numeric|digits:14|unique:students',
                'type_id'     => 'required|numeric|exists:types,id',
                'email'       => 'nullable|email|unique:students',
                'password'    => ['nullable','string','confirmed',Password::defaults()],
                'role'        => 'required|string|min:1',
                'image'       => 'nullable|file|image',
                'address'     => 'nullable|string',
                'notes'       => 'nullable|string',
                'group_ids'     => 'required|array',
                'group_ids.*'   => 'exists:subjects,id',
                'payment_status_id' => 'required|exists:payment_statuses,id|in:1,2,3'
            ];
        } else {
            $rules = [
                'name'        => 'required|string',
                /*'user_name'   => [
                    'required',
                    'string',
                    Rule::unique('students')->ignore($this->student),
                    function ($attribute, $value, $fail) {
                        if (
                            Admin::where('user_name', $value)->exists() ||
                            Teacher::where('user_name', $value)->exists()
                        )
                            $fail(__("The $attribute already exists."));
                    }
                ],*/
                'phone'       => [
                    'required',
                    'numeric',
                    'regex:/^01?\d{9}$/',
                    'digits:11',
                    // Rule::unique('students')->ignore($this->student),
                    // function ($attribute, $value, $fail) {
                    //     if (
                    //         Admin::where('phone', $value)->exists() ||
                    //         Teacher::where('phone', $value)->orWhere('whatsapp', $value)->exists() ||
                    //         Student::where('whatsapp', $value)->where('id', '!=', $this->student)->exists()
                    //     )
                    //         $fail(__("The $attribute already exists."));
                    // }
                ],
                'whatsapp'    => [
                    'required',
                    'numeric',
                    'regex:/^01?\d{9}$/',
                    'digits:11',
                    // Rule::unique('students')->ignore($this->student),
                    // function ($attribute, $value, $fail) {
                    //     if (
                    //         Admin::where('phone', $value)->exists() ||
                    //         Teacher::where('phone', $value)->orWhere('whatsapp', $value)->exists() ||
                    //         Student::where('phone', $value)->where('id', '!=', $this->student)->exists()
                    //     )
                    //         $fail(__("The $attribute already exists."));
                    // }
                ],
                'national_id' => [
                    'nullable',
                    'numeric',
                    'digits:14',
                    Rule::unique('students')->ignore($this->student)
                ],
                'email'       => ['nullable', 'email', Rule::unique('students')->ignore($this->student)],
                'password'    => ['nullable','string','confirmed',Password::defaults()],
                'type_id'     => 'required|numeric|exists:types,id',
                'role'        => 'required|string|min:1',
                'image'       => 'nullable|file|image',
                'address'     => 'nullable|string',
                'notes'       => 'nullable|string',
                'group_ids'     => 'required|array',
                'group_ids.*'   => 'exists:subjects,id',
                'payment_status_id' => 'required|exists:payment_statuses,id',
            ];
        }
        return $rules;
    }
}
