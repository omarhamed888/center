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

        for ($i=1; $i <= 2; $i++) { 
            $teacher = Teacher::updateOrCreate([
                'id' => $i
            ], [
                'name'           => 'Teacher'.$i,
                'user_name'      => 'teacher'.$i,
                'phone'          => '0100111111'.(($i+1)*2),
                'password'       => Hash::make("123456789"),
                'image'          => 'teachers/default.png'
            ]);

            $teacher->assignRole('Teacher');
        }
    }
}
