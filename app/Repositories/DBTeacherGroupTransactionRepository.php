<?php

namespace App\Repositories;
use App\RepositoryInterface\TeacherGroupTransactionInterface;
use App\Models\TeacherTransaction;
use App\Models\TeacherTransactionDetail;
use App\Models\Teacher;
use App\Models\Group;
use Carbon\Carbon;

class DBTeacherGroupTransactionRepository implements TeacherGroupTransactionInterface
{

    public function getAll()
    {
        return TeacherTransaction::with('academic_year')->get();
    }

    public function create(array $request)
    {
        $transaction = TeacherTransaction::updateOrCreate([
            'billing_month' => $request['billing_month'],
            'academic_year_id' => $request['academic_year_id']
        ], [
            'billing_month' => $request['billing_month'],
            'academic_year_id' => $request['academic_year_id']
        ]);

        foreach ($request['amount'] as $group_id => $amount) {
            $record = TeacherTransactionDetail::updateOrCreate([
                'teacher_transaction_id' => $transaction->id,
                'group_id' => $group_id,
                'teacher_id' => $request['teacher_id'][$group_id]
            ],
            [
                'teacher_transaction_id' => $transaction->id,
                'group_id' => $group_id,
                'teacher_id' => $request['teacher_id'][$group_id],
                'amount' => $amount,
                'discounted' => $request['discounted'][$group_id],
                'bonus' => $request['bonus'][$group_id],
                'paid' => $request['paid'][$group_id],
                'total' => $amount-$request['discounted'][$group_id]+$request['bonus'][$group_id],
                'payment_status_id' => $request['payment_status_id'][$group_id]
            ]);
        }
        return $transaction->id;
    }

    public function findById(int $id)
    {
        return TeacherTransaction::with(['transactions', 'academic_year'])->findOrFail($id);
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

    public function getPaidTeachers($academic_year_id = null, string $search = null)
    {
        return Teacher::where('active', 1)
                ->with(['groups' => function ($q) use ($academic_year_id) {
                    $q->where('academic_year_id', $academic_year_id);
                }])
                ->whereHas('groups', function ($q) use ($academic_year_id) {
                    $q->where('academic_year_id', $academic_year_id);
                })
                ->get();

        /*return Group::whereHas('student_group')
            ->when($academic_year_id, function ($qry) use ($academic_year_id) {
                $qry->where('academic_year_id', $academic_year_id);
            })
            ->with(['teacher'])
            ->whereHas('teacher', function ($q) use ($search) {
                $q->where('active', 1)
                    ->where('name', 'like', '%' . $search . '%')
                    ->orWhere('code', 'like', '%' . $search . '%');
            })
            ->get();*/
    }

    public function getTransactionDetailsGroups($transactionId)
    {
        $groupIds = $this->findById($transactionId)->transactions->pluck('group_id')->toArray();
        return Group::whereIn('id', $groupIds)->get();
    }
}
