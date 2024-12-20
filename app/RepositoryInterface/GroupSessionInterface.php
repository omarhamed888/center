<?php

namespace App\RepositoryInterface;

interface GroupSessionInterface {

    public function getGroupsWithStudents();

    public function getAll();

    public function create(array $request);

    public function findById(int $id);

    public function update(int $id, array $request);

    public function delete(int $id);

    public function updateStudentAttendance(int $id, array $request);
}
