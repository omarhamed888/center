<?php

namespace App\Repositories;
use App\RepositoryInterface\CrudRepositoryInterface;
use App\Models\StudentGroup;
use App\Models\Group;
use App\Models\Student;

class DBStudentGroupsRepository implements CrudRepositoryInterface
{
    public function getAll()
    {
        return Group::withTranslation()
            ->whereHas('student_group')
            ->get();
    }

    public function create(array $request)
    {
        return StudentGroup::create($request);
    }

    public function findById($id, $locale = null)
    {
        return StudentGroup::findOrFail($id);
    }

    public function update(int $id, array $request)
    {
        $studentGroup = $this->findById($id);
        foreach ($request as $field=>$value) {
            $studentGroup->$field = $value;
        }
        return $studentGroup->save();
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

    public function deleteById($id, $value)
    {
        return StudentGroup::where($id, $value)->delete();
    }

    public function getGroupStudents($groupId)
    {
        return Student::with('student_group')
            ->whereHas('student_group', function ($query) use ($groupId) {
                $query->where('group_id', $groupId);
            })
            ->get();
    }

    public function getGroups($groupId = null)
    {
        $query = Group::withTranslation()
            ->with('student_group')
            ->whereDoesntHave('student_group');

        if ($groupId) {
            $query->orWhere('id', $groupId);
        }

        return $query;
    }

    public function getStudents(array $excludedStudentIds = [], $search = '')
    {
        return Student::where(function ($subQuery) use ($search) {
                $subQuery->where('name', 'like', '%' . $search . '%')
                        ->orWhere('code', 'like', '%' . $search . '%');
            })
            ->when(!empty($excludedStudentIds), function ($query) use ($excludedStudentIds) {
                $query->whereNotIn('id', $excludedStudentIds);
            });
    }
}
