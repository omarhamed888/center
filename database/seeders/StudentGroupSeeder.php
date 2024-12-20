<?php

namespace Database\Seeders;

use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use App\Models\StudentGroup;

class StudentGroupSeeder extends Seeder
{
    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        DB::statement('SET FOREIGN_KEY_CHECKS=0;');
        DB::table('student_groups')->truncate();
        DB::statement('SET FOREIGN_KEY_CHECKS=1;');

        $data = array_map(function ($studentId) {
            return [
                'academic_year_id' => 1,
                'student_id' => $studentId,
                'group_id' => 3,
            ];
        }, [100, 79, 93]);

        $data2 = array_map(function ($studentId) {
            return [
                'academic_year_id' => 1,
                'student_id' => $studentId,
                'group_id' => 1,
            ];
        }, [60, 26, 27, 11, 10]);

        StudentGroup::insert($data);
        StudentGroup::insert($data2);
    }
}
