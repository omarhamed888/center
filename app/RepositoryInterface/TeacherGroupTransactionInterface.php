<?php

namespace App\RepositoryInterface;

interface TeacherGroupTransactionInterface {

    public function getAll();

    public function create(array $request);

    public function findById(int $id);

    public function update(int $id, array $request);

    public function delete(int $id);

    public function getPaidTeachers(int $academic_year_id, string $search = null);
}
