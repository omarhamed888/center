<?php

namespace App\RepositoryInterface;

interface GroupTransactionInterface
{
    public function getAll();

    public function create(array $request, $editMode = false);
    
    public function findById(int $id);

    public function update(int $id, array $request);

    public function delete(int $id);

    public function getGroupsWithStudents(int $groupId = null);

    public function getGroupStudents(int $groupId, string $billing_month = null, string $search = '');

    public function getTransactionStudents(int $groupId, string $billing_month, int $academic_year_id, string $search = '');
}
