<?php

namespace Database\Seeders;

use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Support\Facades\DB;
use Illuminate\Database\Seeder;
use App\Models\HomeworkStatus;

class HomeworkStatusSeeder extends Seeder
{
    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        DB::statement('SET FOREIGN_KEY_CHECKS=0;');
        DB::table('homework_statuses')->truncate();
        DB::statement('SET FOREIGN_KEY_CHECKS=1;');

        HomeworkStatus::updateOrCreate([
            'id' => 1
        ],
        [
            'active' => 1,
            'color' => '#28A745',
            'en' => [
                'name' => 'Done',
            ],
            'ar' => [
                'name' => 'أدى',
            ]
        ]);

        HomeworkStatus::updateOrCreate([
            'id' => 2
        ],
        [
            'active' => 1,
            'color' => '#DC3545',
            'en' => [
                'name' => 'Not Done',
            ],
            'ar' => [
                'name' => 'لم يؤدي',
            ]
        ]);

    }
}
