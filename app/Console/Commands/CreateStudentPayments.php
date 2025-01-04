<?php

namespace App\Console\Commands;

use Illuminate\Console\Command;
use App\Models\StudentTransaction;
use App\Models\StudentTransactionDetail;
use App\Models\Student;
use App\Models\Group;
use Carbon\Carbon;

class CreateStudentPayments extends Command
{
    /**
     * The name and signature of the console command.
     *
     * @var string
     */
    protected $signature = 'app:create-student-payments';

    /**
     * The console command description.
     *
     * @var string
     */
    protected $description = 'Create student payments in first day of every month.';

    /**
     * Execute the console command.
     */
    public function handle()
    {
        $now = Carbon::now();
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
                $studentIds = Student::
                    whereHas('student_group', function ($query) use ($group) {
                        $query->where('group_id', $group->id)
                            ->where('academic_year_id', $group->academic_year_id);
                    })
                    ->whereNotIn('id', function ($q) use ($group, $previousMonth) {
                        return $q->select('student_transaction_details.student_id')
                            ->from('student_transaction_details')
                            ->join('student_transactions', 'student_transaction_details.student_transaction_id', '=', 'student_transactions.id')
                            ->where('student_transactions.group_id', $group->id)
                            ->where('student_transactions.billing_month', $previousMonth)
                            ->where('student_transactions.academic_year_id', $group->academic_year_id);
                    })
                    ->pluck('id')
                    ->toArray();

                if ($studentIds) {
                    $transaction = StudentTransaction::updateOrCreate([
                            'billing_month' => $previousMonth,
                            'group_id' => $group->id,
                            'academic_year_id' => $group->academic_year_id
                        ], [
                            'billing_month' => $previousMonth,
                            'group_id' => $group->id,
                            'academic_year_id' => $group->academic_year_id
                        ]);
                    $data = array_map(function ($studentId) use ($group, $now, $transaction) {
                            return [
                                'student_transaction_id' => $transaction->id,
                                'student_id' => $studentId,
                                'amount' => $group->payment_student,
                                'payment_date' => $now,
                            ];
                        }, $studentIds);

                    StudentTransactionDetail::insert($data);
                    $this->info("Payment created for students group.");
                }

            }

            $this->info('Student payment check completed.');
        }
    }

}
