<?php

namespace App\RepositoryInterface;

interface StudentGroupInterface {

    public function getAll($group_id = null);

    public function create();

    public function findById(array $request);

    public function update(int $id);

    public function delete(int $id, array $request);

    public function deleteById(int $id);

    public function getGroupStudents(int $id);

    public function getGroups(int $id);

    public function getStudents(int $id);

    public function findByGroupId(int $id);
    
    public function getAllByGroupId(int $id);
}
