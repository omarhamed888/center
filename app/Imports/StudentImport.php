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
use App\Models\StudentGroup;
use App\Models\Group;
use App\Rules\EachExists;
use App\Rules\UniqueStudentSchedule;
use Maatwebsite\Excel\Concerns\WithChunkReading;

class StudentImport implements ToCollection, WithHeadingRow, WithValidation, WithChunkReading
{
    public function chunkSize(): int
    {
        return 30; 
    }

    public function collection(Collection $rows)
    {
        $errors = [];
        foreach ($rows as $index => $row) {
            $student = Student::updateOrCreate(
                ['code' => $row['code'], 'email' => $row['email']],
                [
                    'name'        => $row['name'],
                    'type_id'     => $row['type_id'],
                    'email'       => $row['email'],
                    'phone'       => $row['phone'],
                    'whatsapp'    => $row['whatsapp'],
                    'national_id' => $row['national_id'] ?? null,
                    'password'    => '$2y$12$jZZ5wfDUVZYaXZIw/djlxePyoNbAg6wuEcYi790yUDH0PlVBsr96C',//Hash::make('123456789'),
                    'image'       => $row['image'] ?? null,
                    'address'     => $row['address'] ?? null,
                    'notes'       => $row['notes'] ?? null,
                    'payment_status_id' => $row['payment_status_id'],
                ]
            );

            if ($row['group_id']) {
                $groupIds = array_map('trim', explode(',', str_replace(' ', '', $row['group_id'])));

                foreach ($groupIds as $groupId) {
                    $group = Group::find($groupId);

                    $rule = new UniqueStudentSchedule($student->id, $groupId);
                    $existingGroup = StudentGroup::where('student_id', $student->id)
                        ->where('group_id', $groupId)
                        ->first();

                    if ($existingGroup) {
                        continue;
                    }

                    if (!$rule->passes('groupId', $groupId)) {
                        $errors[] = [
                            'row' => $index + 2,
                            'error' => __("Conflicting Schedule for Group ID:", [
                                "groupId" => $groupId
                            ])
                        ];
                        continue;
                    }

                    StudentGroup::updateOrCreate([
                        'student_id' => $student->id,
                        'group_id' => $groupId,
                        'academic_year_id' => $group->academic_year_id,
                    ]);
                }
            }

            if ($row['code']) {
                $student->update(['code' => $row['code']]);
            }

            $student->syncRoles($row['role_id'] ?? 4);
        }

        if (!empty($errors)) {
            session(['import_errors' => $errors]);
        }
    }

    public function rules(): array
    {
        return [
            '*.name' => 'required|string',
            '*.group_id' => ['nullable', 'regex:/^(\s*\d+\s*,)*\s*\d+\s*$/', new EachExists],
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
            '*.role_id' => 'required|min:1|exists:roles,id',
            'payment_status_id' => 'required|exists:payment_statuses,id|in:1,2,3',
        ];
    }
}
