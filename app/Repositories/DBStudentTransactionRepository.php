<?php

namespace App\Repositories;
use App\RepositoryInterface\StudentTransactionInterface;
use App\Models\StudentTransaction;
use Illuminate\Support\Facades\DB;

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

    public function create(array $request)
    {

    }

    public function findById($id)
    {

    }

    public function update(int $id, array $request)
    {

    }

    public function delete(int $id)
    {

    }
}
