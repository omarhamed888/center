<?php

namespace App\Console\Commands;

use Illuminate\Console\Command;
use App\Models\GroupSession;
use App\Models\Group;
use App\Models\StudentAttendance;
use App\Models\GroupSchedule;
use Carbon\Carbon;
use App\Models\DailyFollowUp;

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
        $currentDateTime = $now->format('Y-m-d H:i');

        $schedules = GroupSchedule::where('day_of_week', $today)
            ->whereHas('academicYear', function ($query) use ($now) {
                $query->where('start_date', '<=', $now)
                    ->where('end_date', '>=', $now);
            })
            ->whereHas('students', function ($q) {
                $q->whereColumn('student_groups.academic_year_id', 'groups.academic_year_id');
            })
            ->get();

        $schedulesByTime = $schedules->groupBy('start_time');

        // foreach ($schedulesByTime as $time => $schedules) {
        //     foreach ($schedules as $schedule) {
        //         $exists = GroupSession::where([
        //             'group_id' => $schedule->group_id,
        //             'teacher_id' => $schedule->teacher->id,
        //             'subject_id' => $schedule->subject_id,
        //             'session_date' => $currentDateTime,
        //             'academic_year_id' => $schedule->academic_year->id
        //         ])->exists();

        //         if (!$exists) {
        //             $session = GroupSession::create([
        //                 'group_id' => $schedule->group_id,
        //                 'teacher_id' => $schedule->teacher->id,
        //                 'subject_id' => $schedule->subject_id,
        //                 'academic_year_id' => $schedule->academic_year->id,
        //                 'session_date' => $currentDateTime,
        //             ]);

        //             $studentIds = $schedule->group->student_group()
        //                 ->where('student_groups.academic_year_id', $schedule->group->academic_year_id)
        //                 ->pluck('student_id')
        //                 ->toArray();

        //             $data = array_map(function ($studentId) use ($session) {
        //                     return [
        //                         'group_session_id' => $session->id,
        //                         'student_id' => $studentId,
        //                         'active' => 1,
        //                     ];
        //                 }, $studentIds);

        //             StudentAttendance::insert($data);

        //             $data = array_map(function ($studentId) use ($session) {
        //                 return [
        //                     'group_session_id' => $session->id,
        //                     'student_id' => $studentId,
        //                     'homework_status_id' => 1,
        //                     'student_behavior_id' => 1,
        //                     'academic_year_id' => $session->academic_year_id,
        //                 ];
        //             }, $studentIds);

        //             DailyFollowUp::insert($data);

        //             $this->info("Session created for group {$schedule->group_id} at {$time}.");
        //         } else {
        //             $this->info("Session already exists for group {$schedule->group_id} at {$time}.");
        //         }
        //     }
        // }

        $this->info('Sessions check completed at '.$currentDateTime);
    }
}
