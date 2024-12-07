<?php

namespace App\Repositories;
use App\RepositoryInterface\GradeRepositoryInterface;
use App\Models\Grade;

class DBGradeRepository implements GradeRepositoryInterface
{
    public function getAll()
    {
        return Grade::withTranslation()
            ->with(['subject' => function ($query) {
                $query->withTranslation();
            }])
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
        return $data->save();
    }

    public function delete(int $id)
    {
        $data = $this->findById($id);
        return $data->delete();
    }

}
