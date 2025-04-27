<?php

namespace App\Repositories;
use App\RepositoryInterface\CrudRepositoryInterface;
use App\Models\GradeSettings;

class DBGradeSettingsRepository implements CrudRepositoryInterface
{
    public function getAll()
    {
        return GradeSettings::withTranslation()
            ->select(['id', 'active', 'color', 'value'])
            ->get();
    }

    public function create(array $request)
    {
        $locale = getDefaultLanguageCode();
        $data = [
            'color' => $request['color'],
            'value' => $request['value'],
            $locale => [
                'name' => $request['name']
            ]
        ];
        return GradeSettings::create($data);
    }

    public function findById($id, $locale = null)
    {
        return GradeSettings::withTranslation($locale)->findOrFail($id);
    }

    public function update(int $id, array $request)
    {
        $data = $this->findById($id, $request['locale']);
        $data->translateOrNew($request['locale'])->name = $request['name'];
        $data->color = $request['color'];
        $data->value = $request['value'];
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
        return GradeSettings::withTranslation()
            ->where('active', 1)
            ->get();
    }
}
