<?php

namespace App\Console\Commands;

use Illuminate\Console\Command;
use App\Models\GroupSession;
use App\Models\Group;
use App\Models\StudentAttendance;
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
        $todayDayOfWeek = $now->dayOfWeek; 
        $currentTime = $now->format('H:i');
        $currentDateTime = $now->format('Y-m-d H:i');

        $groups = Group::whereHas('academic_year', function ($query) use ($now) {
                $query->where('start_date', '<=', $now)
                      ->where('end_date', '>=', $now);
            })
            ->whereHas('group_schedule', function ($query) use ($todayDayOfWeek, $currentTime) {
                $query->where('day_of_week', $todayDayOfWeek)
                      ->where('start_time', $currentTime);
            })
            ->with([
                'student_group',
                // 'teacher', 
                'group_schedule',
                'academic_year',
                'subject' => function ($query) {
                    $query->withTranslation();
                },
                'classroom' => function ($query) {
                    $query->withTranslation();
                },
                'study_class' => function ($query) {
                    $query->withTranslation();
                }
            ])
            ->get();
dd($groups);
        foreach ($groups as $group) {
            $sessionExists = GroupSession::where('group_id', $group->id)
                ->where('academic_year_id', $group->academic_year_id)
                ->where('session_date', $currentDateTime)
                ->exists();

            if (!$sessionExists) {
                $session = GroupSession::create([
                    'group_id' => $group->id,
                    'teacher_id' => $group->teacher_id,
                    'subject_id' => $group->subject_id,
                    'academic_year_id' => $group->academic_year_id,
                    'session_date' => $currentDateTime,
                ]);

                $studentIds = $group->student_group()
                    ->where('student_groups.academic_year_id', $group->academic_year_id)
                    ->pluck('student_id')
                    ->toArray();

                $data = array_map(function ($studentId) use ($session) {
                        return [
                            'group_session_id' => $session->id,
                            'student_id' => $studentId,
                        ];
                    }, $studentIds);

                StudentAttendance::insert($data);

                $this->info("Session created for group {$group->id}.");
            } else {
                $this->info("Session already exists for group {$group->id}.");
            }
        }

        $this->info('Sessions check completed at '.$currentDateTime);
    }

}
