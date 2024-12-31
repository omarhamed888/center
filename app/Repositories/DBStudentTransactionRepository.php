<?php

namespace App\Repositories;
use App\RepositoryInterface\StudentTransactionInterface;
use App\Models\StudentTransaction;
use App\Models\StudentTransactionDetail;
use App\Models\Group;
use App\Models\Student;
use Carbon\Carbon;

class DBStudentTransactionRepository implements StudentTransactionInterface
{

    public function getAll()
    {
        return StudentTransaction::with([
                'group',
                'academic_year',
                'transactions'
            ])
            ->get();
    }

    public function getGroupsWithStudents($groupId = null)
    {
        return Group::withTranslation()
            ->whereHas('student_group', function ($query) {
                $query->whereColumn('student_groups.academic_year_id', 'groups.academic_year_id');
            })
            ->withCount(['student_group' => function ($q) {
                $q->whereColumn('student_groups.academic_year_id', 'groups.academic_year_id');
            }])
            ->with(['student_transactions' => function ($q) {
                $q->join('groups', 'student_transactions.group_id', '=', 'groups.id')
                    ->whereColumn('student_transactions.academic_year_id', 'groups.academic_year_id');
            }])
            ->when($groupId, function ($qry) use ($groupId) {
                $qry->where('id', $groupId);
            })
            ->get();
    }

    public function getGroupStudents(int $groupId, string $billing_month = null, string $search = '')
    {
        $group = Group::where('id', $groupId)
            ->with('student_group')->first();
        return $group->students()
            ->when($billing_month, function ($qry) use ($billing_month, $group) {
                $qry->with(['transactions' => function ($q) use ($billing_month, $group) {
                    $q->whereHas('transaction', function ($query) use ($billing_month, $group) {
                        $query->where('billing_month', $billing_month)
                            ->where('academic_year_id', $group->academic_year_id)
                            ->where('group_id', $group->id);
                    });
                }]);
            }) 
            ->where('student_groups.academic_year_id', $group->academic_year_id)
            ->where(function ($subQuery) use ($search) {
                $subQuery->where('name', 'like', '%' . $search . '%')
                    ->orWhere('code', 'like', '%' . $search . '%');
            })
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

    public function create(array $request)
    {
        $now = Carbon::now();
        $transaction = StudentTransaction::updateOrCreate([
                'group_id' => $request['group_id'],
                'billing_month' => $request['billing_month'],
                'academic_year_id' => $request['academic_year_id']
            ],
            [
                'group_id' => $request['group_id'],
                'billing_month' => $request['billing_month'],
                'academic_year_id' => $request['academic_year_id']
            ]);
        foreach ($request['paid'] as $studentId => $value) {
            StudentTransactionDetail::updateOrCreate([
                'student_transaction_id' => $transaction->id,
                'student_id' => $studentId
            ],
            [
                'student_transaction_id' => $transaction->id,
                'student_id' => $studentId,
                'payment_date' => $now,
                'amount' => $request['amount'],
                'paid' => $request['paid'][$studentId],
                'remain' => $request['remain'][$studentId],
                'payment_status_id' => $request['payment_status_id'][$studentId],
                'discounted' => $request['payment_status_id'][$studentId]==2?($request['amount']-$request['paid'][$studentId]):0.00,
            ]);
        }
        return $transaction->id;
    }

    public function findById($id)
    {
        return StudentTransaction::with(['transactions', 'academic_year', 'group'])->findOrFail($id);
    }

    public function update(int $id, array $request)
    {
        $this->create($request);
    }

    public function delete(int $id)
    {
        $transaction = $this->findById($id);
        $transaction->transactions()->delete();
        return $transaction->delete();
    }

    public function storeStudentTransaction(array $request)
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
        return $request['student_id'];
    }
}
