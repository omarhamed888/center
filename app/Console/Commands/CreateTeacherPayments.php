<?php

namespace App\Console\Commands;

use Illuminate\Console\Command;
use App\Models\Group;
use App\Models\TeacherTransaction;
use App\Models\TeacherTransactionDetail;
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
        $paymentType = getPaymentType();

        if ($currentAcademicYearId && $paymentType == 'monthly') {
            $groups = Group::where('academic_year_id', $currentAcademicYearId)
                ->whereHas('student_group', function ($q) use ($currentAcademicYearId) {
                        $q->where('academic_year_id', $currentAcademicYearId);
                    })
                ->with([
                    'teacher', 
                    'academic_year',
                    'student_group'
                ])
                ->get();

            foreach ($groups as $group) {
                $existingPayment = TeacherTransaction::where('billing_month', $previousMonth)
                    ->where('academic_year_id', $group->academic_year_id)
                    ->whereHas('transactions', function ($q) use ($group) {
                        $q->where('teacher_id', $group->teacher_id)
                            ->where('group_id', $group->id);
                    })
                    ->exists();

                if (!$existingPayment) {
                    $transaction = TeacherTransaction::updateOrCreate([
                        'billing_month' => $previousMonth,
                        'academic_year_id' => $group->academic_year_id
                    ], [
                        'billing_month' => $previousMonth,
                        'academic_year_id' => $group->academic_year_id
                    ]);
                    $payment = TeacherTransactionDetail::create([
                        'teacher_transaction_id' => $transaction->id,
                        'group_id' => $group->id,
                        'teacher_id' => $group->teacher_id,
                        'amount' => $group->payment_teacher,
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

}
