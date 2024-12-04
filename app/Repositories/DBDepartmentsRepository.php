<?php

namespace App\Repositories;
use App\RepositoryInterface\CrudRepositoryInterface;
use App\Models\Department;

class DBDepartmentsRepository implements CrudRepositoryInterface
{
    public function getAll()
    {
        return Department::withTranslation()
            ->with(['subjects' => function ($query) {
                $query->withTranslation();
            }])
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
        return Department::create($data);
    }

    public function findById($id, $locale = null)
    {
        return Department::withTranslation($locale)->findOrFail($id);
    }

    public function update(int $id, array $request)
    {
        $data = $this->findById($id, $request['locale']);
        $data->translateOrNew($request['locale'])->name = $request['name'];
        return $data->save();
    }

    public function delete(int $id)
    {
        $data = $this->findById($id);
        return $data->delete();
    }

    public function active(int $id, string $value)
    {
        $data = $this->findById($id);
        if (!$data)
            return response()->json( array('type' => 'error', 'text' => __('Something went wrong during the process.')) );
        $data->active = ($value == 'true') ? 1 : 0;
        $data->save();
        if ($value == 'true') 
            return response()->json( array('type' => 'success', 'text' => __('Record activated successfully.')) );
        return response()->json( array('type' => 'success', 'text' => __('Record deactivated successfully.')) );
    }

    public function getActiveRecords()
    {
        return Department::withTranslation()
            ->with(['subjects' => function ($query) {
                $query->withTranslation();
            }])
            ->where('active', 1)
            ->get();
    }

}
