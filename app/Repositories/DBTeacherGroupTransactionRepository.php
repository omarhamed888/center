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

        foreach ($request['amount'] as $index => $amount) {
            $record = TeacherTransactionDetail::updateOrCreate([
                'teacher_transaction_id' => $transaction->id,
                'group_id'   => $request['group_id'][$index],
                'subject_id' => $request['subject_id'][$index],
                'teacher_id' => $request['teacher_id'][$index]
            ],
            [
                'teacher_transaction_id' => $transaction->id,
                'group_id' => $request['group_id'][$index],
                'subject_id' => $request['subject_id'][$index],
                'payment_type' => $request['payment_type'][$index],
                'teacher_id' => $request['teacher_id'][$index],
                'amount' => $amount,
                'discounted' => $request['discounted'][$index],
                'bonus' => $request['bonus'][$index],
                'paid' => $request['paid'][$index],
                'total' => $amount-$request['discounted'][$index]+$request['bonus'][$index],
                'payment_status_id' => $request['payment_status_id'][$index]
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
        $teachers = Teacher::where('active', 1)
            ->with(['groupTeacherSubjects' => function ($q) use ($academic_year_id) {
                $q->where('academic_year_id', $academic_year_id)
                ->with(['group', 'subject']);
            }])
            ->whereHas('groupTeacherSubjects', function ($q) use ($academic_year_id) {
                $q->where('academic_year_id', $academic_year_id);
            });

        if ($search) {
            $teachers = $teachers->where('name', 'like', '%' . $search . '%')
                ->orWhere('code', 'like', '%' . $search . '%');
        }

        return $teachers->get();
    }

    public function getTransactionDetailsGroups($transactionId)
    {
        $groupIds = $this->findById($transactionId)->transactions->pluck('group_id')->toArray();
        return Group::whereIn('id', $groupIds)->get();
    }
}
