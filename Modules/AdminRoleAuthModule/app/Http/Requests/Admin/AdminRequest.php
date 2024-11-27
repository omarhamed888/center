<?php

namespace Modules\AdminRoleAuthModule\Http\Requests\Admin;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rules\Password;
use Illuminate\Validation\Rule;

class AdminRequest extends FormRequest
{
    /**
     * Get the validation rules that apply to the request.
     */
    public function rules(): array
    {
        if ($this->getMethod() == 'POST') {
            $rules = [
                'name'        => 'required|string',
                'user_name'   => 'required|string|unique:admins',
                'phone'       => 'required|numeric|digits_between:7,15|unique:admins',
                'national_id' => 'nullable|numeric|digits_between:8,20|unique:admins',
                'email'       => 'nullable|email|unique:admins',
                'password'    => ['required','string','confirmed',Password::defaults()],
                'role'        => 'required|string|min:1',
                'image'       => 'nullable|file|image',
                'address'     => 'nullable|string',
            ];
        } else {
            $rules = [
                'name'        => 'required|string',
                'user_name'   => ['required', 'string', Rule::unique('admins')->ignore($this->admin)],
                'phone'       => ['required', 'numeric', 'digits_between:7,15', Rule::unique('admins')->ignore($this->admin)],
                'national_id' => ['nullable', 'numeric', 'digits_between:8,20', Rule::unique('admins')->ignore($this->admin)],
                'email'       => ['nullable', 'email', Rule::unique('admins')->ignore($this->admin)],
                'password'    => ['nullable','string','confirmed',Password::defaults()],
                'role'        => 'required|string|min:1',
                'image'       => 'nullable|file|image',
                'address'     => 'nullable|string',
            ];
        }
        return $rules;
    }

    /**
     * Determine if the user is authorized to make this request.
     */
    public function authorize(): bool
    {
        return true;
    }
}
