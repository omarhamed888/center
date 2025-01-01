<?php

namespace App\Http\Requests\Settings;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class GradesRequest extends FormRequest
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
                'subject_id'   => 'required|numeric|exists:subjects,id',
                'final_grade'  => 'required|integer',
                'grading_type' => ['required', 'string', Rule::in(['percentage', 'absolute'])],
                'color'        => 'required|array',
                'color.*'      => 'required|string',
                'name'         => 'required|array',
                'name.*'       => 'required|string|distinct',
                'min_value'    => 'required|array',
                'min_value.*'  => 'required|numeric|distinct',
                'max_value'    => 'required|array',
                'max_value.*'  => 'required|numeric|distinct',
            ];
        } else {
            $rules = [
                'subject_id'   => 'required|numeric|exists:subjects,id',
                'final_grade'  => 'required|integer',
                'grading_type' => ['required', 'string', Rule::in(['percentage', 'absolute'])],
                'color'        => 'required|array',
                'color.*'      => 'required|string',
                'name'         => 'required|array',
                'name.*'       => 'required|string|distinct',
                'min_value'    => 'required|array',
                'min_value.*'  => 'required|numeric|distinct',
                'max_value'    => 'required|array',
                'max_value.*'  => 'required|numeric|distinct',
            ];
        }
        return $rules;
    }
}
