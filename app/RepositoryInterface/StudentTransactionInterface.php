<?php

namespace App\RepositoryInterface;

interface StudentTransactionInterface
{
    public function getAll();

    public function create(array $request);
    
    public function findById(int $id);

    public function update(int $id, array $request);

    public function delete(int $id);

    public function getStudentPayments(int $groupId, int $studentId, int $academicYearId, $remain = false);

    public function getGroupStudents(int $groupId, $studentId = null);

    public function getAllStudentPyments(int $groupId, int $studentId, int $academicYearId);
}
