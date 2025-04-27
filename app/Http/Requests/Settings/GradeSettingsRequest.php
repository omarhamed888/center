<?php

namespace App\Http\Requests\Settings;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class GradeSettingsRequest extends FormRequest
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
                'name'    => 'required|string|unique:grade_setting_translations,name',
                'color'    => 'required|string|unique:grade_settings,color',
                'value'    => 'required|numeric|min:0',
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
                    Rule::unique('grade_setting_translations')->ignore($this->grade_settings, 'grade_settings_id'),
                ],
                'color'   => [
                    'required',
                    'string',
                    Rule::unique('grade_settings')->ignore($this->grade_settings),
                ],
                'value'   => [
                    'required',
                    'numeric',
                    Rule::unique('grade_settings')->ignore($this->grade_settings),
                ],
            ];
        }
    }
}
