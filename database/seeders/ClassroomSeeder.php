<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use App\Models\Classroom;

class ClassroomSeeder extends Seeder
{
    public function run(): void
    {
        DB::statement('SET FOREIGN_KEY_CHECKS=0;');
        DB::table('classrooms')->truncate();
        DB::statement('SET FOREIGN_KEY_CHECKS=1;');

        Classroom::updateOrCreate([
            'id' => 1
        ],
        [
            'active' => 1,
            'en' => [
                'name' => 'Hall 1',
            ],
            'ar' => [
                'name' => 'قاعة ١',
            ]
        ]);

        Classroom::updateOrCreate([
            'id' => 2
        ],
        [
            'active' => 1,
            'en' => [
                'name' => 'Hall 2',
            ],
            'ar' => [
                'name' => 'قاعة ٢',
            ]
        ]);
    }
}
