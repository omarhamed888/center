<?php

namespace Database\Seeders;

use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use App\Models\Student;
use Hash;

class StudentSeeder extends Seeder
{
    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        DB::statement('SET FOREIGN_KEY_CHECKS=0;');
        DB::table('students')->truncate();
        DB::statement('SET FOREIGN_KEY_CHECKS=1;');

        $student = Student::updateOrCreate([
            'id' => 1
        ], [
            'name'           => 'Student',
            'user_name'      => 'student',
            'phone'          => '01001111114',
            'password'       => Hash::make("123456789"),
            'image'          => 'students/default.png',
            'type_id'        => 1
        ]);

        $student->assignRole('Student');
        
        Student::factory()->count(100)->create();
    }
}
