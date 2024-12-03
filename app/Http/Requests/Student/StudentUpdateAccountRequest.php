<?php

namespace App\Http\Requests\Student;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rules\Password;
use Illuminate\Validation\Rule;
use Modules\AdminRoleAuthModule\Models\Admin;
use App\Models\Student;
use App\Models\Teacher;

class StudentUpdateAccountRequest extends FormRequest
{
    public $user_id;
    
    /**
     * Get the validation rules that apply to the request.
     */
    public function rules(): array
    {
        $this->user_id = auth()->user()->id;
        return [
            'name'        => 'required|string',
            'user_name'   => [
                'required', 
                'string', 
                Rule::unique('students')->ignore($this->user_id),
                function ($attribute, $value, $fail) {
                    if (
                        Admin::where('user_name', $value)->exists() ||
                        Teacher::where('user_name', $value)->exists()
                    )
                        $fail(__("The $attribute already exists."));
                }
            ],
            'phone'       => [
                'required',
                'numeric',
                'regex:/^01?\d{9}$/',
                'digits:11',
                Rule::unique('students')->ignore($this->user_id),
                function ($attribute, $value, $fail) {
                    if (
                        Admin::where('phone', $value)->exists() ||
                        Teacher::where('phone', $value)->orWhere('whatsapp', $value)->exists() ||
                        Student::where('whatsapp', $value)->where('id', '!=', $this->user_id)->exists()
                    )
                        $fail(__("The $attribute already exists."));
                }
            ],
            'whatsapp'    => [
                'required', 
                'numeric', 
                'regex:/^01?\d{9}$/', 
                'digits:11', 
                Rule::unique('students')->ignore($this->user_id),
                function ($attribute, $value, $fail) {
                    if (
                        Admin::where('phone', $value)->exists() ||
                        Teacher::where('phone', $value)->orWhere('whatsapp', $value)->exists() ||
                        Student::where('phone', $value)->where('id', '!=', $this->user_id)->exists()
                    )
                        $fail(__("The $attribute already exists."));
                }
            ],
            'national_id' => ['nullable', 'numeric', 'digits:14', Rule::unique('students')->ignore($this->user_id)],
            'email'       => ['nullable', 'email', Rule::unique('students')->ignore($this->user_id)],
            'image'       => 'nullable|file|image',
            'address'     => 'nullable|string',
        ];
    }

    /**
     * Determine if the user is authorized to make this request.
     */
    public function authorize(): bool
    {
        return true;
    }
}
