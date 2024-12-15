<?php

namespace App\Repositories;

use App\RepositoryInterface\StudentGroupInterface;
use App\Models\StudentGroup;
use App\Models\Group;
use App\Models\Student;

class DBStudentGroupsRepository implements StudentGroupInterface
{
    public function getAll()
    {
        return Group::withTranslation()
            ->whereHas('student_group', function ($query) {
                $query->whereColumn('student_groups.academic_year_id', 'groups.academic_year_id');
            })
            ->withCount('student_group')
            ->get();
    }

    public function create(array $request)
    {
        $groupId = $request['group_id'];
        $studentIds = $request['student_id'];
        $academic_year_id = $request['academic_year_id'];

        $data = array_map(function ($studentId) use ($groupId, $academic_year_id) {
            return [
                'student_id'       => $studentId,
                'group_id'         => $groupId,
                'academic_year_id' => $academic_year_id
            ];
        }, $studentIds);

        return StudentGroup::insert($data);

        /*$studentGroups = [];

        foreach ($studentIds as $studentId) {
            $studentGroups[] = [
                'group_id' => $groupId,
                'student_id' => $studentId,
            ];
        }
        return StudentGroup::insert($studentGroups);*/
    }

    public function findById($id, $locale = null)
    {
        return StudentGroup::findOrFail($id);
    }

    public function update(int $id, array $request)
    {
        $groupId = $request['group_id'];
        $newStudentIds = $request['student_id'];
        $academic_year_id = $request['academic_year_id'];
        
        $existingStudentIds = StudentGroup::where('group_id', $groupId)
            ->pluck('student_id')
            ->toArray();

        $studentsToRemove = array_diff($existingStudentIds, $newStudentIds);
        $studentsToAdd = array_diff($newStudentIds, $existingStudentIds);

        if (!empty($studentsToRemove)) {
            StudentGroup::where('group_id', $groupId)
                ->whereIn('student_id', $studentsToRemove)
                ->delete();
        }

        $studentGroups = [];
        foreach ($studentsToAdd as $studentId) {
            $studentGroups[] = [
                'group_id' => $groupId,
                'student_id' => $studentId,
                'academic_year_id' => $academic_year_id,
            ];
        }

        if (!empty($studentGroups)) {
            StudentGroup::insert($studentGroups);
        }
        return true;
    }

    public function delete(int $id)
    {
        $data = $this->findById($id);
        return $data->delete();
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
            ->whereHas('group_schedule')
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

    public function findByGroupId($groupId)
    {
        return StudentGroup::where('group_id', $groupId)->firstOrFail();
    }

    public function getAllByGroupId($groupId)
    {
        return StudentGroup::where('group_id', $groupId)->get();
    }
}
