<?php

namespace App\Http\Requests\Settings;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use App\Rules\UniquAcademicYear;

class AcademicYearRequest extends FormRequest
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
                'name'       => 'required|string',
                'start_date' => 'required|date|before:end_date',
                'end_date'   => ['required', 'date', 'after:start_date', new UniquAcademicYear(request('start_date'), request('end_date'))],
            ];
        } else {
            return [
                'locale'  => [
                    'required',
                    'string',
                    Rule::in(config()->get('translatable.locales')),
                    'exists:languages,code'
                ],
                'name'       => 'required|string',
                'start_date' => 'required|date|before:end_date',
                'end_date'   => ['required', 'date', 'after:start_date', new UniquAcademicYear(request('start_date'), request('end_date'), $this->academic_year)],
            ];
        }
    }
}
