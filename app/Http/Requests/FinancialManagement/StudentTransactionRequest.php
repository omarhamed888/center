<?php

namespace App\Http\Requests\FinancialManagement;

use Illuminate\Foundation\Http\FormRequest;

class StudentTransactionRequest extends FormRequest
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
                'group_id'            => 'required|exists:groups,id',
                'student_id' 		  => 'required|exists:students,id',
                'academic_year_id' 	  => 'required|numeric|exists:academic_years,id',
                'amount' 		   	  => 'required',
                'paid' 		       	  => 'required|array',
                'paid.*' 		   	  => 'required|numeric|min:0',
                'remain' 		   	  => 'required|array',
                'remain.*' 		   	  => 'required|numeric|min:0',
                'payment_status_id'   => 'required|array',
                'payment_status_id.*' => 'required|numeric|exists:payment_statuses,id',
                'discounted'          => 'required|array',
                'discounted.*'        => 'required|numeric',
            ];
        } else {
            return [
                'group_id'            => 'required|exists:groups,id',
                'student_id'          => 'required|exists:students,id',
                'academic_year_id'    => 'required|numeric|exists:academic_years,id',
                'amount'              => 'required',
                'paid'                => 'required|array',
                'paid.*'              => 'required|numeric|min:0',
                'remain'              => 'required|array',
                'remain.*'            => 'required|numeric|min:0',
                'payment_status_id'   => 'required|array',
                'payment_status_id.*' => 'required|numeric|exists:payment_statuses,id',
                'transaction_id'      => 'required|array',
                'transaction_id.*'    => 'required|numeric|exists:student_transaction_details,id',
                'discounted'          => 'required|array',
                'discounted.*'        => 'required|numeric',
            ];
        }
    }
}
