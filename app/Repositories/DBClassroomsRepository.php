<?php

namespace App\Repositories;
use App\RepositoryInterface\CrudRepositoryInterface;
use App\Models\Classroom;

class DBClassroomsRepository implements CrudRepositoryInterface
{
    public function getAll()
    {
        return Classroom::withTranslation()
            ->select(['id', 'active'])
            ->get();
    }

    public function create(array $request)
    {
        $locale = getDefaultLanguageCode();
        $data = [
            $locale => [
                'name' => $request['name']
            ]
        ];
        return Classroom::create($data);
    }

    public function findById($id, $locale = null)
    {
        return Classroom::withTranslation($locale)->findOrFail($id);
    }

    public function update(int $id, array $request)
    {
        $classroom = $this->findById($id, $request['locale']);
        $classroom->translateOrNew($request['locale'])->name = $request['name'];
        return $classroom->save();
    }

    public function delete(int $id)
    {
        $classroom = $this->findById($id);
        return $classroom->delete();
    }

    public function active(int $id, string $value)
    {
        $classroom = $this->findById($id);
        if (!$classroom)
            return response()->json( array('type' => 'error', 'text' => __('Something went wrong during the process.')) );
        $classroom->active = ($value == 'true') ? 1 : 0;
        $classroom->save();
        if ($value == 'true')
            return response()->json( array('type' => 'success', 'text' => __('Record activated successfully.')) );
        return response()->json( array('type' => 'success', 'text' => __('Record deactivated successfully.')) );
    }

    public function getActiveRecords()
    {
        return Classroom::withTranslation()
            ->where('active', 1)
            ->get();
    }

}
