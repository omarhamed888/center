<?php

namespace App\Repositories;
use App\RepositoryInterface\TeacherTransactionInterface;
use App\Models\TeacherTransaction;
use App\Models\TeacherTransactionDetail;
use Carbon\Carbon;

class DBTeacherTransactionRepository implements TeacherTransactionInterface
{

    public function getAll()
    {
        return TeacherTransaction::with('academic_year')->get();
    }

    public function create(array $request)
    {
        $now = Carbon::now();
        
    }

    public function findById(int $id)
    {
        
    }

    public function update(int $id, array $request)
    {
        
    }

    public function delete(int $id)
    {
        
    }
}
