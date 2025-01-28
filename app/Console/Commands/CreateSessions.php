<?php

namespace App\Console\Commands;

use Illuminate\Console\Command;
use App\Models\GroupSession;
use App\Models\Group;
use App\Models\StudentAttendance;
use App\Models\GroupSchedule;
use Carbon\Carbon;

class CreateSessions extends Command
{
    /**
     * The name and signature of the console command.
     *
     * @var string
     */
    protected $signature = 'app:create-sessions';

    /**
     * The console command description.
     *
     * @var string
     */
    protected $description = 'Create group sessions based on the group schedules';

    /**
     * Execute the console command.
     */
    public function handle()
    {
        $now = Carbon::now();
        $today = $now->dayOfWeek; 
        $currentDate = $now->toDateString();
        $currentTime = $now->format('H:i');
        $currentDateTime = $now->format('Y-m-d H:i');

        $schedules = GroupSchedule::where([
                'day_of_week' => $today,
                'start_time' => $currentTime
            ])
            ->whereHas('academicYear', function ($query) use ($now) {
                $query->where('start_date', '<=', $now)
                      ->where('end_date', '>=', $now);
            })
            ->get();

        foreach ($schedules as $schedule) {
            $exists = GroupSession::where([
                'group_id' => $schedule->group_id,
                'teacher_id' => $schedule->teacher->id,
                'subject_id' => $schedule->subject_id,
                'session_date' => $currentDateTime,
                'academic_year_id' => $schedule->academic_year->id
            ])->exists();

            if (!$exists) {
                GroupSession::create([
                    'group_id' => $schedule->group_id,
                    'teacher_id' => $schedule->teacher->id,
                    'subject_id' => $schedule->subject_id,
                    'academic_year_id' => $schedule->academic_year->id,
                    'session_date' => $currentDateTime,
                ]);
                $this->info('Group sessions have been successfully generated.');
            }
        }

        $this->info('nothing created.'. $currentTime);
    }

}
