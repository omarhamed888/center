<?php

namespace App\Imports;

use Illuminate\Support\Collection;
use Maatwebsite\Excel\Concerns\ToCollection;
use Maatwebsite\Excel\Concerns\WithHeadingRow;
use Maatwebsite\Excel\Concerns\WithValidation;
use Modules\AdminRoleAuthModule\Models\Admin;
use App\Models\Student;
use App\Models\Teacher;
use Hash;

class GradeImport implements ToCollection, WithHeadingRow, WithValidation
{
    public function collection(Collection $rows)
    {
        foreach ($rows as $row) {
            $ExamGrades = ExamGrades::updateOrCreate(
                ['code' => $row['code']],
                [
                    'test_id'        => $row['name'],
                    'type_id'     => $row['type_id'],
                    'email'       => $row['email'],
                    'phone'       => $row['phone'],
                    'whatsapp'    => $row['whatsapp'],
                    'national_id' => $row['national_id']??null,
                    'password'    => Hash::make('123456789'),
                    'image'       => $row['image'] ?? null,
                    'address'     => $row['address'] ?? null,
                    'notes'       => $row['notes'] ?? null,
                ]
            );
            $student->update(['code' => $row['code']]);
            $student->syncRoles($row['role_id']??4);
        }
    }

    public function rules(): array
    {
        return [
            '*.name' => 'required|string',
            /*'*.user_name' => [
                'nullable',
                'string',
                'unique:students,user_name',
                function ($attribute, $value, $fail) {
                    if (
                        Admin::where('user_name', $value)->exists() ||
                        Teacher::where('user_name', $value)->exists()
                    ) {
                        $fail(__("The $attribute already exists."));
                    }
                },
            ],*/
            '*.phone' => [
                'required',
                'numeric',
                'regex:/^01?\d{9}$/',
                'digits:11',
            ],
            '*.whatsapp' => [
                'required',
                'numeric',
                'regex:/^01?\d{9}$/',
                'digits:11',
            ],
            '*.national_id' => 'nullable|numeric|digits:14|unique:students,national_id',
            '*.type_id' => 'required|numeric|exists:types,id',
            '*.email' => 'nullable|email|unique:students,email',
            '*.password' => 'required',
            '*.role_id' => 'required|min:1',
        ];
    }
}