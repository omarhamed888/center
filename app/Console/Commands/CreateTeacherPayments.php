<?php

namespace App\Console\Commands;

use Illuminate\Console\Command;
use App\Models\Group;
use App\Models\TeacherTransaction;
use Carbon\Carbon;

class CreateTeacherPayments extends Command
{
    /**
     * The name and signature of the console command.
     *
     * @var string
     */
    protected $signature = 'app:create-teacher-payments';

    /**
     * The console command description.
     *
     * @var string
     */
    protected $description = 'Create teacher payments in first day of every month.';

    /**
     * Execute the console command.
     */
    public function handle()
    {
        $now = Carbon::now();
        $currentMonth = $now->format('Y-m');
        $nextMonth = $now->addMonth()->format('Y-m');
        $previousMonth = $now->subMonth()->format('Y-m');
        $currentAcademicYearId = getCurrentAcademicYear();

        $groups = Group::whereHas('academic_year', function ($query) use ($now) {
                $query->where('start_date', '<=', $now)
                      ->where('end_date', '>=', $now);
            })
            ->with([
                'teacher', 
                'academic_year',
                'student_group'
            ])
            ->get();

        foreach ($groups as $group) {
            $existingPayment = TeacherTransaction::where('group_id', $group->id)
                ->where('teacher_id', $group->teacher_id)
                ->where('billing_month', $previousMonth)
                ->where('academic_year_id', $group->academic_year_id)
                ->exists();

            if (!$existingPayment) {
                $payment = TeacherTransaction::create([
                    'billing_month' => $previousMonth,
                    'group_id' => $group->id,
                    'teacher_id' => $group->teacher_id,
                    'academic_year_id' => $group->academic_year_id,
                    'amount' => $group->payment_teacher,
                    'paid' => $group->payment_teacher,
                    'payment_date' => $now,
                ]);

                $this->info("Payment created for teacher group.");
            } else {
                $this->info("Payment for this month is already recorded.");
            }
        }

        $this->info('Teacher payment check completed.');
    }

}
