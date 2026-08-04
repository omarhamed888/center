<?php

namespace App\Repositories;
use App\RepositoryInterface\StudentTransactionInterface;
use App\Models\StudentTransaction;
use App\Models\StudentTransactionDetail;
use App\Models\Group;
use Carbon\Carbon;
use Illuminate\Support\Facades\DB;

class DBStudentTransactionRepository implements StudentTransactionInterface
{

    public function getAll()
    {
        return StudentTransactionDetail::
            select([
                'group_translations.name AS group_name',
                'academic_year_translations.name AS academic_year_name',
                'student_id',
                'student_transactions.group_id',
                'student_transactions.academic_year_id',
                DB::raw('SUM(amount) as total_amount'),
                DB::raw('SUM(discounted) as total_discounted'), 
                DB::raw('SUM(paid) as total_paid'), 
                DB::raw('SUM(remain) as total_remain') 
            ])
            ->with('student')
            ->join('student_transactions', 'student_transactions.id', '=', 'student_transaction_details.student_transaction_id')
            ->join('group_translations', 'group_translations.group_id', '=', 'student_transactions.group_id') 
            ->join('academic_year_translations', 'academic_year_translations.academic_year_id', '=', 'student_transactions.academic_year_id') 
            ->groupBy('student_id', 'student_transactions.group_id', 'student_transactions.academic_year_id')
            ->orderBy('student_transactions.academic_year_id', 'DESC')
            ->get();
    }

    public function getStudentPayments($groupId, $studentId, $academicYearId, $remain = false)
    {
        return StudentTransactionDetail::
            join('student_transactions', function ($join) use ($groupId, $academicYearId) {
                $join->on('student_transaction_details.student_transaction_id', '=', 'student_transactions.id')
                    ->where('student_transactions.group_id', $groupId)
                    ->where('student_transactions.academic_year_id', $academicYearId);;
            })
            ->where('student_transaction_details.student_id', $studentId)
            ->when($remain, function ($qry) {
                $qry->where('student_transaction_details.remain', '>', 0);
            })
            ->when(!$remain, function ($qry) {
                $qry->where('student_transaction_details.remain', 0);
            })
            ->get();
    }

    public function getAllStudentPyments($groupId, $studentId, $academicYearId)
    {
        return StudentTransactionDetail::select('student_transactions.*', 'student_transaction_details.*')
            ->join('student_transactions', function ($join) use ($groupId, $academicYearId) {
                $join->on('student_transaction_details.student_transaction_id', '=', 'student_transactions.id')
                    ->where('student_transactions.group_id', $groupId)
                    ->where('student_transactions.academic_year_id', $academicYearId);;
            })
            ->where('student_transaction_details.student_id', $studentId)
            ->get();
    }

    public function getGroupStudents(int $groupId, $studentId = null)
    {
        $group = Group::where('id', $groupId)
            ->with('student_group')->first();
        return $group->students()
            ->when($studentId, function ($qry) use ($studentId) {
                $qry->where('student_id', $studentId);
            }) 
            ->where('student_groups.academic_year_id', $group->academic_year_id)
            ->get();
    }

    public function findById($id)
    {
        return StudentTransaction::with(['transactions', 'academic_year', 'group'])->findOrFail($id);
    }

    public function update(array $request)
    {
        foreach ($request['transaction_id'] as $key => $id) {
            $transaction = StudentTransactionDetail::find($id);
            $transaction->paid = $request['paid'][$key];
            $transaction->remain = $request['remain'][$key];
            $transaction->discounted = $request['discounted'][$key];
            $transaction->payment_status_id = $request['payment_status_id'][$key];
            $transaction->save();
        }
        return true;
    }

    public function delete(int $group_id, int $student_id, int $academic_year_id)
    {
        $records = StudentTransaction::where([
            'group_id' => $group_id,
            'academic_year_id' => $academic_year_id
        ])->get();
        $records->each( function ($item, $key) use ($student_id) {
            $item->transactions->each(function ($record) {
                $record->delete();  
            });
        });
    }

    public function create(array $request)
    {
        $now = Carbon::now();
        
        foreach ($request['paid'] as $billing_month => $value) {
            $transaction = StudentTransaction::updateOrCreate([
                'group_id' => $request['group_id'],
                'billing_month' => $billing_month,
                'academic_year_id' => $request['academic_year_id']
            ],
            [
                'group_id' => $request['group_id'],
                'billing_month' => $billing_month,
                'academic_year_id' => $request['academic_year_id']
            ]);

            $existing = StudentTransactionDetail::where([
                    'student_transaction_id' => $transaction->id,
                    'student_id' => $request['student_id']
                ])->first();

            if (!$existing) {
                StudentTransactionDetail::updateOrCreate([
                    'student_transaction_id' => $transaction->id,
                    'student_id' => $request['student_id']
                ],
                [
                    'student_transaction_id' => $transaction->id,
                    'student_id' => $request['student_id'],
                    'payment_date' => $now,
                    'amount' => $request['amount'],
                    'paid' => $request['paid'][$billing_month],
                    'remain' => $request['remain'][$billing_month],
                    'payment_status_id' => $request['payment_status_id'][$billing_month],
                    'discounted' => $request['payment_status_id'][$billing_month]==2?($request['amount']-$request['paid'][$billing_month]):0.00,
                ]);
            } else {
                if ($request['payment_status_id'][$billing_month] == 3 && $existing->remain > 0)
                    $request['payment_status_id'][$billing_month] = 2;

                $existing->payment_date = $now;
                $existing->paid += $request['paid'][$billing_month];
                $existing->remain = $request['remain'][$billing_month];
                $existing->payment_status_id = $request['payment_status_id'][$billing_month];
                $existing->discounted = $request['payment_status_id'][$billing_month]==2?($request['amount']-$existing->paid):0.00;
                $existing->save();
            }
        }
        return [$request['group_id'], $request['student_id']];
    }

    public function getStudentTransactions(int $groupId, int $studentId)
    {
        return StudentTransactionDetail::select('student_transactions.*', 'student_transaction_details.*')
            ->join('student_transactions', function ($join) use ($groupId) {
                $join->on('student_transaction_details.student_transaction_id', '=', 'student_transactions.id')
                    ->where('student_transactions.group_id', $groupId);
            })
            ->where('student_transaction_details.student_id', $studentId)
            ->get();
    }
}
