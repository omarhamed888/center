<?php

namespace App\Repositories;
use App\RepositoryInterface\CrudRepositoryInterface;
use App\Models\AcademicYear;

class DBAcademicYearRepository implements CrudRepositoryInterface
{
    public function getAll()
    {
        return AcademicYear::withTranslation()->get();
    }

    public function create(array $request)
    {
        $locale = getDefaultLanguageCode();
        $data = [
            'start_date' => $request['start_date'],
            'end_date' => $request['end_date'],
            $locale => [
                'name' => $request['name']
            ]
        ];
        return AcademicYear::create($data);
    }

    public function findById($id, $locale = null)
    {
        return AcademicYear::withTranslation($locale)->findOrFail($id);
    }

    public function update(int $id, array $request)
    {
        $data = $this->findById($id, $request['locale']);
        $data->translateOrNew($request['locale'])->name = $request['name'];
        $data->start_date = $request['start_date'];
        $data->end_date = $request['end_date'];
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
        return AcademicYear::withTranslation()
            ->where('active', 1)
            ->get();
    }

}
