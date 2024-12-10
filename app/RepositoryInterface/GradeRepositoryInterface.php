<?php

namespace App\RepositoryInterface;

interface GradeRepositoryInterface {

    public function getSubjectsHaveNoGrades();

    public function getAll();

    public function create(array $request);

    public function findById(int $id);

    public function update(int $id, array $request);

    public function delete(int $id);
}
