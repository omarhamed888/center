<?php

namespace App\RepositoryInterface;

interface StudentGroupInterface {

    public function getAll();

    public function create(array $request);

    public function update(array $request);

    public function delete(int $id, int $academic_year_id);

    public function getGroupStudents(int $id, int $academic_year_id = null);

    public function getGroups(int $id);

    public function getStudents(array $excludedStudentIds, $search);

}
