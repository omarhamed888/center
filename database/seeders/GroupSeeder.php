<?php

namespace Database\Seeders;

use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use App\Models\Group;

class GroupSeeder extends Seeder
{
    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        DB::statement('SET FOREIGN_KEY_CHECKS=0;');
        DB::table('groups')->truncate();
        DB::statement('SET FOREIGN_KEY_CHECKS=1;');

        Group::updateOrCreate([
            'id' => 1
        ],
        [
            'study_class_id' => 1,
            "subject_id" => 1,
            "teacher_id" => 1,
            "classroom_id" => 1,
            "academic_year_id" => 1,
            "payment_teacher" => 3000,
            "payment_student" => 200,
            "student_number" => 100,
            'ar' => [
                'name' => 'المجموعة الأولى',
            ]
        ]);

        Group::updateOrCreate([
            'id' => 2
        ],
        [
            'study_class_id' => 1,
            "subject_id" => 2,
            "teacher_id" => 1,
            "classroom_id" => 1,
            "academic_year_id" => 1,
            "payment_teacher" => 3000,
            "payment_student" => 200,
            "student_number" => 100,
            'ar' => [
                'name' => 'المجموعة الثانية',
            ]
        ]);

        Group::updateOrCreate([
            'id' => 3
        ],
        [
            'study_class_id' => 2,
            "subject_id" => 3,
            "teacher_id" => 1,
            "classroom_id" => 2,
            "academic_year_id" => 1,
            "payment_teacher" => 3000,
            "payment_student" => 200,
            "student_number" => 100,
            'ar' => [
                'name' => 'المجموعة الثالثة',
            ]
        ]);
    }
}
