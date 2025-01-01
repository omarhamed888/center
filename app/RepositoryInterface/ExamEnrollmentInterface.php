<?php

namespace App\RepositoryInterface;

interface ExamEnrollmentInterface {

    public function getGroupsWithStudents();

    public function getAll();

    public function create(array $request);

    public function findById(int $id);

    public function update(int $id, array $data);

    public function delete(int $id);

}
