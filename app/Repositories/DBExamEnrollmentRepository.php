<?php

namespace App\Repositories;
use App\RepositoryInterface\CrudRepositoryInterface;
use App\Models\ExamEnrollment;
use App\Traits\ImageTrait;

class DBExamEnrollmentRepository implements CrudRepositoryInterface
{
    use ImageTrait;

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
        if (isset($data['image'])) {
            $data['image'] = $this->verifyAndUpload($data, 'image', 'exams');
        }
        return ExamEnrollment::create($data);
    }

    public function findById($id, $locale = null)
    {
        return ExamEnrollment::findOrFail($id);
    }

    public function update(int $id, array $data)
    {
        $examEnrollment = $this->findById($id);

        if (isset($data['image'])) {
            if ($examEnrollment->getRawOriginal('image') != null)
                $this->deleteFile('exams/' . $examEnrollment->getRawOriginal('image'));
            $data['image'] = $this->verifyAndUpload($data, 'image', 'exams');
        }

        $examEnrollment->update($data);
        return $examEnrollment;
    }

    public function delete(int $id)
    {
        $data = $this->findById($id);

        if ($data->getRawOriginal('image') != null)
            $this->deleteFile('admins/'.$data->getRawOriginal('image'));

        return $data->delete();
    }

    public function active(int $id, string $value)
    {

    }

    public function getActiveRecords()
    {
        
    }
    
}
