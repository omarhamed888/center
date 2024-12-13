<?php

namespace Database\Seeders;

use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use App\Models\AcademicYear;

class AcademicYearSeeder extends Seeder
{
    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        DB::statement('SET FOREIGN_KEY_CHECKS=0;');
        DB::table('academic_years')->truncate();
        DB::statement('SET FOREIGN_KEY_CHECKS=1;');

        AcademicYear::updateOrCreate([
            'id' => 1
        ],
        [
            'start_date' => "2024-12-01",
            "end_date" => "2025-01-31",
            'ar' => [
                'name' => 'التيرم الأول ١',
            ]
        ]);
    }
}
