<?php

namespace Database\Seeders;

use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use App\Models\GroupSchedule;

class GroupScheduleSeeder extends Seeder
{
    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        DB::statement('SET FOREIGN_KEY_CHECKS=0;');
        DB::table('group_schedules')->truncate();
        DB::statement('SET FOREIGN_KEY_CHECKS=1;');

        GroupSchedule::updateOrCreate([
            'id' => 1
        ],
        [
            'group_id' => 3,
            "day_of_week" => 1,
            "start_time" => "10:00",
            "end_time" => "12:00"
        ]);

        GroupSchedule::updateOrCreate([
            'id' => 2
        ],
        [
            'group_id' => 3,
            "day_of_week" => 4,
            "start_time" => "13:00",
            "end_time" => "15:00"
        ]);

        GroupSchedule::updateOrCreate([
            'id' => 3
        ],
        [
            'group_id' => 1,
            "day_of_week" => 6,
            "start_time" => "20:00",
            "end_time" => "22:00"
        ]);

        GroupSchedule::updateOrCreate([
            'id' => 4
        ],
        [
            'group_id' => 1,
            "day_of_week" => 2,
            "start_time" => "14:00",
            "end_time" => "16:00"
        ]);
    }
}
