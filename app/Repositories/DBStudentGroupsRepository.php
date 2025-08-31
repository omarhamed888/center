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
        $currentAcademicYearId = getCurrentAcademicYear();

        $groups = Group::withTranslation()
        ->whereHas('student_group', function ($query) use ($currentAcademicYearId) {
            $query->where('student_groups.academic_year_id', $currentAcademicYearId);
        })
        ->get();
        
        foreach ($groups as $group) {
            // Count student_group records (current approach)
            $studentGroupCount = StudentGroup::where('group_id', $group->id)
                ->where('academic_year_id', $currentAcademicYearId)
                ->count();
            
            // Count distinct students (like Livewire does)
            $studentCount = Student::whereHas('student_group', function ($query) use ($group, $currentAcademicYearId) {
                    $query->where('group_id', $group->id)
                        ->where('student_groups.academic_year_id', $currentAcademicYearId);
                })
                ->count();
        }
        
        // Return the correct count (matching Livewire)
        $groups->each(function ($group) use ($currentAcademicYearId) {
            $group->student_group_count = Student::whereHas('student_group', function ($query) use ($group, $currentAcademicYearId) {
                    $query->where('group_id', $group->id)
                        ->where('student_groups.academic_year_id', $currentAcademicYearId);
                })
                ->count();
        });
        
        return $groups;
    }

    public function create(array $request)
    {
        $groupId = $request['group_id'];
        $studentIds = $request['student_id'];
        $academic_year_id = $request['academic_year_id'];

        foreach ($studentIds as $studentId) {
            StudentGroup::create([
                'student_id'       => $studentId,
                'group_id'         => $groupId,
                'academic_year_id' => $academic_year_id,
            ]);
        }

        return true;
    }

    public function update(array $request)
    {
        $groupId = $request['group_id'];
        $studentIds = $request['student_id'];
        $academic_year_id = $request['academic_year_id'];
        $existingStudentIds = StudentGroup::where([
                'group_id' => $groupId, 
                'academic_year_id' => $academic_year_id
            ])
            ->whereIn('student_id', $studentIds)
            ->pluck('student_id')
            ->toArray();
        $studentsToAdd = array_diff($studentIds, $existingStudentIds);
        StudentGroup::where([
                'group_id' => $groupId, 
                'academic_year_id' => $academic_year_id
            ])
            ->whereNotIn('student_id', $studentIds)
            ->delete();
        $request['student_id'] = $studentsToAdd;
        if (!empty($request['student_id']))
            $this->create($request);
        return true;
    }

    public function delete(int $id, int $academic_year_id)
    {
        return StudentGroup::where([
                'group_id' => $id, 
                'academic_year_id' => $academic_year_id
            ])->delete();
    }

    public function getGroupStudents($groupId, $academic_year_id = null)
    {
        return Student::with('student_group')
            ->whereHas('student_group', function ($query) use ($groupId, $academic_year_id) {
                $query->where('group_id', $groupId)
                    ->where('student_groups.academic_year_id', $academic_year_id);
            })
            ->get();
    }

    public function getGroups($groupId = null)
    {
        $currentAcademicYearId = getCurrentAcademicYear();

        $query = Group::withTranslation()
            ->with('student_group')
            ->whereHas('group_schedule')
            ->whereDoesntHave('student_group', function ($q) {
                $q->whereColumn('student_groups.academic_year_id', 'groups.academic_year_id');
            })
            ->where('academic_year_id', $currentAcademicYearId);
            
        if ($groupId) {
            $query = Group::withTranslation()->where('id', $groupId);
        }
        return $query;
    }

    public function getStudents(array $excludedStudentIds = [], $search = '')
    {
        return Student::where('active', 1)
            ->where(function ($subQuery) use ($search) {
                $subQuery->where('name', 'like', '%' . $search . '%')
                    ->orWhere('code', 'like', '%' . $search . '%');
            })
            ->when(!empty($excludedStudentIds), function ($query) use ($excludedStudentIds) {
                $query->whereNotIn('id', $excludedStudentIds);
            });
    }

}
