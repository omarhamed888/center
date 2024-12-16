<?php

namespace App\Repositories;
use App\RepositoryInterface\CrudRepositoryInterface;
use App\Models\ExamEnrollment;

class DBExamEnrollmentRepository implements CrudRepositoryInterface
{
    public function getAll()
    {
        return ExamEnrollment::with([
            'academic_year',
            'teacher',
            'subject' => function ($query) {
                $query->withTranslation();
            },
            'group' => function ($query) {
                $query->withTranslation();
            },
        ])
        ->get();
    }

    public function create(array $data)
    {
        return ExamEnrollment::create($data);
    }

    public function findById($id, $locale = null)
    {
        return ExamEnrollment::findOrFail($id);
    }

    public function update(int $id, array $data)
    {
        $examEnrollment = $this->findById($id);
        $examEnrollment->update($data);
        return $examEnrollment;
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
