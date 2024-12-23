<?php

namespace App\Repositories;
use App\RepositoryInterface\ExamEnrollmentInterface;
use App\Models\ExamEnrollment;
use App\Models\Group;
use App\Traits\ImageTrait;

class DBExamEnrollmentRepository implements ExamEnrollmentInterface
{
    use ImageTrait;

    public function getGroups()
    {
        return Group::withTranslation()
            ->with([
                'teacher', 
                'group_schedule',
                'academic_year',
                'subject' => function ($query) {
                    $query->withTranslation();
                },
                'classroom' => function ($query) {
                    $query->withTranslation();
                },
                'study_class' => function ($query) {
                    $query->withTranslation();
                }
            ])
            ->whereHas('student_group')
            ->get();
    }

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

    public function findById(int $id)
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
    
}
