<?php

namespace App\Repositories;
use App\RepositoryInterface\CrudRepositoryInterface;
use App\Models\DailyStudy;

class DBDailyStudysRepository implements CrudRepositoryInterface
{
    public function getAll()
    {
        return DailyStudy::withTranslation()
            ->select(['id', 'active', 'color'])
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
        return DailyStudy::create($data);
    }

    public function findById($id, $locale = null)
    {
        return DailyStudy::withTranslation($locale)->findOrFail($id);
    }

    public function update(int $id, array $request)
    {
        $dailyStudy = $this->findById($id, $request['locale']);
        $dailyStudy->translateOrNew($request['locale'])->name = $request['name'];
        $dailyStudy->color = $request['color'];
        return $dailyStudy->save();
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
        return DailyStudy::withTranslation()
            ->where('active', 1)
            ->get();
    }

}
