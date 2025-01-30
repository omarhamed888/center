<?php

namespace App\Http\Requests\FinancialManagement;

use Illuminate\Foundation\Http\FormRequest;

class TeacherGroupTransactionRequest extends FormRequest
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
        return [
            'academic_year_id' 	  => 'required|numeric|exists:academic_years,id',
            'billing_month'       => 'required|string',
            'amount' 		   	  => 'required',
            'paid' 		       	  => 'required|array',
            'paid.*' 		   	  => 'required|numeric|min:0',
            'bonus' 		   	  => 'required|array',
            'bonus.*' 		   	  => 'required|numeric|min:0',
            'payment_status_id'   => 'required|array',
            'payment_status_id.*' => 'required|numeric|exists:payment_statuses,id',
            'discounted'          => 'required|array',
            'discounted.*'        => 'required|numeric',
            'teacher_id'          => 'required|array',
            'teacher_id.*'        => 'required|numeric|exists:teachers,id',
            'group_id'            => 'nullable|array',
            'group_id.*'          => 'nullable|numeric|exists:groups,id',
            'subject_id'          => 'nullable|array',
            'subject_id.*'        => 'nullable|numeric|exists:subjects,id',
            'payment_type'        => 'required|array',
            'payment_type.*'      => 'required|string',
        ];
    }
}
