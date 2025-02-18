<?php

namespace App\Repositories;
use App\RepositoryInterface\GroupTransactionInterface;
use App\Models\StudentTransaction;
use App\Models\StudentTransactionDetail;
use App\Models\Group;
use Carbon\Carbon;

class DBGroupTransactionRepository implements GroupTransactionInterface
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

        $billingMonthEnd = $billing_month ? Carbon::parse($billing_month)->endOfMonth() : null;

        return $group->students()
            ->when($billing_month, function ($qry) use ($billing_month, $group, $billingMonthEnd) {
                $qry->with(['transactions' => function ($q) use ($billing_month, $group) {
                    $q->whereHas('transaction', function ($query) use ($billing_month, $group) {
                        $query->where('billing_month', $billing_month)
                            ->where('academic_year_id', $group->academic_year_id)
                            ->where('group_id', $group->id);
                    });
                }])
                ->whereHas('student_group', function ($query) use ($billingMonthEnd) {
                    $query->where('created_at', '<=', $billingMonthEnd);
                });
            })
            ->where('student_groups.academic_year_id', $group->academic_year_id)
            ->where(function ($subQuery) use ($search) {
                $subQuery->where('name', 'like', '%' . $search . '%')
                    ->orWhere('code', 'like', '%' . $search . '%');
            })
            ->with('payment_status')
            ->get();
    }

    public function getTransactionStudents(int $groupId, string $billing_month, int $academic_year_id, string $search = '')
    {
        $group = Group::where('id', $groupId)
            ->with('student_group')->first();

        $billingMonthEnd = Carbon::parse($billing_month)->endOfMonth();

        return $group->students()
            ->where('student_groups.academic_year_id', $academic_year_id)
            ->with(['transactions' => function ($q) use ($billing_month, $group, $academic_year_id) {
                $q->whereHas('transaction', function ($query) use ($billing_month, $group, $academic_year_id) {
                    $query->where('billing_month', $billing_month)
                        ->where('academic_year_id', $academic_year_id)
                        ->where('group_id', $group->id);
                });
            }])
            ->whereHas('student_group', function ($query) use ($billingMonthEnd) {
                $query->where('created_at', '<=', $billingMonthEnd);
            })
            ->with('payment_status')
            ->where(function ($subQuery) use ($search) {
                $subQuery->where('name', 'like', '%' . $search . '%')
                    ->orWhere('code', 'like', '%' . $search . '%');
            })
            ->get();
    }

    public function create(array $request/*, $editMode = false*/)
    {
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
            $record = StudentTransactionDetail::updateOrCreate([
                'student_transaction_id' => $transaction->id,
                'student_id' => $studentId
            ],
            [
                'student_transaction_id' => $transaction->id,
                'student_id' => $studentId,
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
        $transaction->transactions->each(function ($record) {
            $record->delete();  
        });
        return $transaction->delete();
    }

    public function getStudentTransactions($groupId, $studentId)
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
