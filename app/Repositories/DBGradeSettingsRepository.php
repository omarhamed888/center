<?php

namespace App\Repositories;
use App\RepositoryInterface\CrudRepositoryInterface;
use App\Models\Grade;

class DBGradeSettingsRepository implements CrudRepositoryInterface
{
    public function getAll()
    {
        return Grade::withTranslation()
            ->select(['id', 'color'])
            ->get();
    }

    public function create(array $request)
    {
        $locale = getDefaultLanguageCode();
        $data = [
            'color' => $request['color'],
            $locale => [
                'name' => $request['name']
            ]
        ];
        return Grade::create($data);
    }

    public function findById($id, $locale = null)
    {
        return Grade::withTranslation($locale)->findOrFail($id);
    }

    public function update(int $id, array $request)
    {
        $data = $this->findById($id, $request['locale']);
        $data->translateOrNew($request['locale'])->name = $request['name'];
        $data->color = $request['color'];
        return $data->save();
    }

    public function delete(int $id)
    {
        $data = $this->findById($id);
        return $data->delete();
    }
}
