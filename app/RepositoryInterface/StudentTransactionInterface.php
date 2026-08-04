<?php

namespace App\RepositoryInterface;

interface StudentTransactionInterface
{
    public function getAll();

    public function create(array $request);
    
    public function findById(int $id);

    public function update(array $request);

    public function delete(int $group_id, int $student_id, int $academic_year_id);

    public function getStudentPayments(int $groupId, int $studentId, int $academicYearId, $remain = false);

    public function getGroupStudents(int $groupId, $studentId = null);

    public function getAllStudentPyments(int $groupId, int $studentId, int $academicYearId);

    public function getStudentTransactions(int $groupId, int $studentId);
}
