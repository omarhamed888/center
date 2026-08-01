<?php

namespace App\Repositories;
use App\RepositoryInterface\ExamEnrollmentInterface;
use App\Models\ExamEnrollment;
use App\Models\Group;
use App\Models\GroupTeacherSubject;
use App\Traits\ImageTrait;

class DBExamEnrollmentRepository implements ExamEnrollmentInterface
{
    use ImageTrait;

    public function getGroupsWithStudents()
    {
        $currentAcademicYear = getCurrentAcademicYear();

        return Group::withTranslation()
            ->whereHas('student_group')
            ->where('academic_year_id', $currentAcademicYear)
            ->with([
                'group_schedule',
                'academic_year',
                'classroom' => function ($query) {
                    $query->withTranslation();
                },
                'study_class' => function ($query) {
                    $query->withTranslation();
                }
            ])
            ->get();
    }

    public function getAll()
    {
        return ExamEnrollment::with([
            'academic_year',
            'subject' => function ($query) {
                $query->withTranslation();
            },
            'teacher',
            'group' => function ($query) {
                $query->withTranslation();
            },
            'groupTeacherSubject' => function ($query) {
                $query->with('teacher');
            }
        ])
        ->get();
    }

    public function create(array $data)
    {
        $group = Group::findOrFail($data['group_id']);
        $data['academic_year_id'] = $group->academic_year_id;

        $groupTeacherSubject = GroupTeacherSubject::where('group_id', $data['group_id'])
            ->where('subject_id', $data['subject_id'])
            ->first();

        if ($groupTeacherSubject) {
            $data['teacher_id'] = $groupTeacherSubject->teacher_id;
        }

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
        $group = Group::findOrFail($data['group_id']);
        $data['academic_year_id'] = $group->academic_year_id;
        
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
