<?php

namespace Database\Seeders;

use Illuminate\Support\Facades\DB;
use Illuminate\Database\Seeder;
use App\Models\StudyClass;

class StudyClassSeeder extends Seeder
{
    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        DB::statement('SET FOREIGN_KEY_CHECKS=0;');
        DB::table('study_classes')->truncate();
        DB::statement('SET FOREIGN_KEY_CHECKS=1;');

        StudyClass::updateOrCreate([
            'id' => 1
        ],
        [
            'active' => 1,
            'en' => [
                'name' => 'Grade Ten',
            ],
            'ar' => [
                'name' => 'الصف الأول الثانوى',
            ]
        ]);

        StudyClass::updateOrCreate([
            'id' => 2
        ],
        [
            'active' => 1,
            'en' => [
                'name' => 'Grade Eleven',
            ],
            'ar' => [
                'name' => 'الصف الثانى الثانوى',
            ]
        ]);

        StudyClass::updateOrCreate([
            'id' => 3
        ],
        [
            'active' => 1,
            'en' => [
                'name' => 'Grade Twelve',
            ],
            'ar' => [
                'name' => 'الصف الثالث الثانوى',
            ]
        ]);
    }
}
