<?php

namespace App\Repositories;
use App\RepositoryInterface\CrudRepositoryInterface;
use App\Models\ExamGrades;

class DBExamGradesRepository implements CrudRepositoryInterface
{
    public function getAll()
    {
        return ExamGrades::with([
            'exam_enrollment',
        ])->get();
    }

    public function create(array $request)
    {
        $grades = $request['grades'];
        $studentIds = $request['student_ids'];
        $testId = $request['test_id'];

        $examGrades = [];

        foreach ($studentIds as $index => $studentId) {
            $examGrades[] = [
                'test_id' => $testId,
                'student_id' => $studentId,
                'grade' => $grades[$index],
            ];
        }

        ExamGrades::insert($examGrades);

        return true;
    }

    public function findById($id, $locale = null)
    {
        return ExamGrades::findOrFail($id);
    }

    public function update(int $id, array $data)
    {
        $examGrade = $this->findById($id);
        $examGrade->update($data);
        return $examGrade;
    }

    public function delete(int $id)
    {
        $data = $this->findById($id);
        return $data->delete();
    }

    public function active(int $id, string $value)
    {
    }

    public function getActiveRecords()
    {
    }
}
