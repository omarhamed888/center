<?php

namespace App\Repositories;
use App\RepositoryInterface\CrudRepositoryInterface;
use App\Models\Finance;

class DBFinancesRepository implements CrudRepositoryInterface
{
    public function getAll()
    {
        return Finance::with([
            'expenses_type' => function ($query) {
                $query->withTranslation();
            },
        ])
        ->get();
    }

    public function create(array $data)
    {
        return Finance::create($data);
    }

    public function findById($id, $locale = null)
    {
        return Finance::findOrFail($id);
    }

    public function update(int $id, array $data)
    {
        $finance = $this->findById($id);
        $finance->update($data);
        return $finance;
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
