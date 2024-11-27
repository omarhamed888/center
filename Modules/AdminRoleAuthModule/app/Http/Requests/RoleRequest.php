<?php

namespace Modules\AdminRoleAuthModule\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class RoleRequest extends FormRequest
{
    /**
     * Get the validation rules that apply to the request.
     */
    public function rules(): array
    {
        if ($this->getMethod() == 'POST') {
            return [
                'name'          => 'required|string|unique:roles',
                'permissions'   => 'required|array|min:1',
                'permissions.*' => 'required|string|distinct',
            ];
        } else {
            return [
                'name'          => ['required', 'string', Rule::unique('roles')->ignore($this->role)],
                'permissions'   => 'required|array|min:1',
                'permissions.*' => 'required|string|distinct',
            ];
        }
    }

    /**
     * Determine if the user is authorized to make this request.
     */
    public function authorize(): bool
    {
        return true;
    }
}
