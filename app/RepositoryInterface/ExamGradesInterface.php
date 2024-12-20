<?php

namespace App\RepositoryInterface;

interface ExamGradesInterface {

    public function getAll();

    public function create(array $request);

    public function findById(int $id);

    public function update(int $id, array $data);

    public function delete($id, $value);

    public function getExams($examId = null);

    public function getGradesForExam($examId);

    public function findByTestId($testId);

    public function updateGrade(array $data);
}
