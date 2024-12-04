<?php

namespace Database\Seeders;

use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Support\Facades\DB;
use Illuminate\Database\Seeder;
use App\Models\StudentBehavior;

class StudentBehaviorSeeder extends Seeder
{
    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        DB::statement('SET FOREIGN_KEY_CHECKS=0;');
        DB::table('student_behaviors')->truncate();
        DB::statement('SET FOREIGN_KEY_CHECKS=1;');

        StudentBehavior::updateOrCreate([
            'id' => 1
        ],
        [
            'active' => 1,
            'color' => '#28A745',
            'en' => [
                'name' => 'Excellent',
            ],
            'ar' => [
                'name' => 'ممتاز',
            ]
        ]);

        StudentBehavior::updateOrCreate([
            'id' => 2
        ],
        [
            'active' => 1,
            'color' => '#FD7E14',
            'en' => [
                'name' => 'Very Good',
            ],
            'ar' => [
                'name' => 'جيد جدا',
            ]
        ]);

        StudentBehavior::updateOrCreate([
            'id' => 3
        ],
        [
            'active' => 1,
            'color' => '#FFC107',
            'en' => [
                'name' => 'Good',
            ],
            'ar' => [
                'name' => 'جيد'
            ]
        ]);

        StudentBehavior::updateOrCreate([
            'id' => 4
        ],
        [
            'active' => 1,
            'color' => '#6C757D',
            'en' => [
                'name' => 'Medium',
            ],
            'ar' => [
                'name' => 'متوسط',
            ]
        ]);

        StudentBehavior::updateOrCreate([
            'id' => 5
        ],
        [
            'active' => 1,
            'color' => '#DC3545',
            'en' => [
                'name' => 'Week',
            ],
            'ar' => [
                'name' => 'ضعيف',
            ]
        ]);
    }
}
