<?php

namespace App\Imports;

use Illuminate\Support\Collection;
use Maatwebsite\Excel\Concerns\ToCollection;
use Maatwebsite\Excel\Concerns\WithHeadingRow;
use App\Models\Student;
use Hash;

class StudentImport implements ToCollection, WithHeadingRow
{
    public function collection(Collection $rows)
    {
        foreach($rows as $key => $row) {
            $count = Student::where('user_name', '=', $row['user_name'])->count();
            if(empty($count)){
                $student = new Student;
                $student->name = $row['name'];
                $student->user_name = $row['user_name'];
                $student->type_id = $row['type_id'];
                $student->email = $row['email'];
                $student->phone = $row['phone'];
                $student->whatsapp = $row['whatsapp'];
                $student->national_id = $row['national_id'];
                $student->password = Hash::make($row['password']);
                $student->save();
                $student->update(['code'=>$row['code']]);
                $student->syncRoles($row['role_id']);
            }
        }
    }
}
