<?php

namespace App\RepositoryInterface;

interface StudentGroupInterface {

    public function getAll(/*$group_id = null*/);

    public function create(array $request);

    public function findById(array $request);

    public function update(int $id, array $request);

    public function delete(int $id);

    public function deleteById(int $id, $value);

    public function getGroupStudents(int $id);

    public function getGroups(int $id);

    public function getStudents(array $excludedStudentIds, $search);

    public function findByGroupId(int $id);

    public function getAllByGroupId(int $id);
}
