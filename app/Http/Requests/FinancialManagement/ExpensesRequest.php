<?php

namespace App\Http\Requests\FinancialManagement;

use Illuminate\Foundation\Http\FormRequest;

class ExpensesRequest extends FormRequest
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
                'expenses_type_id'  => 'required|exists:expenses_types,id',
                'value'   => 'required|numeric|min:0',
                'note'    => 'nullable',
                'finance_date' => 'nullable|date_format:Y-m-d',
            ];
        } else {
            return [
                'expenses_type_id'  => 'required|exists:expenses_types,id',
                'value'   => 'required|numeric|min:0',
                'note'    => 'nullable',
                'finance_date' => 'nullable|date_format:Y-m-d',
            ];
        }
    }
}
