<?php

namespace Database\Seeders;

use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

class ClearTablesSeeder extends Seeder
{
    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        $tables = [
            'academic_years',
            'academic_year_translations',
            'classrooms',
            'classroom_translations',
            'daily_follow_ups',
            'exam_enrollments',
            'exam_grades',
            'expenses_types',
            'expenses_type_translations',
            'finances',
            'grades',
            'grade_translations',
            'groups',
            'group_translations',
            'group_schedules',
            'group_sessions',
            'students',
            'student_attendances',
            'student_behaviors',
            'student_behavior_translations',
            'student_groups',
            'student_transactions',
            'student_transaction_details',
            'study_classes',
            'study_class_translations',
            'subjects',
            'subject_translations',
            'teachers',
            'teacher_transactions',
            'teacher_transaction_details',
        ];

        DB::statement('SET FOREIGN_KEY_CHECKS=0;');

        foreach ($tables as $table) {
            DB::table($table)->truncate();
        }

        DB::statement('SET FOREIGN_KEY_CHECKS=1;');
    }
}
