<?php

namespace App\RepositoryInterface;

interface StudentTransactionInterface
{
    public function getAll();

    public function getGroupsWithStudents(int $groupId = null);

    public function getGroupStudents(int $groupId, string $billing_month = null, string $search = '');

    public function getStudentPayments(int $groupId, int $StudentId, int $academicYearId, $remain = false);

    public function create(array $request);
    
    public function storeStudentTransaction(array $request);

    public function findById(int $id);

    public function update(int $id, array $request);

    public function delete(int $id);
}
