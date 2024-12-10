<?php

namespace App\Repositories;
use App\RepositoryInterface\CrudRepositoryInterface;
use App\Models\StudentGroup;
use App\Models\Group;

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

}
