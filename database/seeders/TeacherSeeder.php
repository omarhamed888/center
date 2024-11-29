<?php

namespace Database\Seeders;

use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use App\Models\Teacher;
use Hash;

class TeacherSeeder extends Seeder
{
    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        DB::statement('SET FOREIGN_KEY_CHECKS=0;');
        DB::table('teachers')->truncate();
        DB::statement('SET FOREIGN_KEY_CHECKS=1;');

        $teacher = Teacher::updateOrCreate([
            'id' => 1
        ], [
            'name'           => 'Teacher',
            'user_name'      => 'teacher',
            'phone'          => '01001111113',
            'password'       => Hash::make("123456789"),
            'image'          => 'teachers/default.png'
        ]);

        $teacher->assignRole('Teacher');
    }
}
