<?php

namespace App\Repositories;
use App\RepositoryInterface\CrudRepositoryInterface;
use App\Models\StudyClass;

class DBStudyClassesRepository implements CrudRepositoryInterface
{
    public function getAll()
    {
        return StudyClass::withTranslation()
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
        return StudyClass::create($data);
    }

    public function findById($id, $locale = null)
    {
        return StudyClass::withTranslation($locale)->findOrFail($id);
    }

    public function update(int $id, array $request)
    {
        $study_class = $this->findById($id, $request['locale']);
        $study_class->translateOrNew($request['locale'])->name = $request['name'];
        return $study_class->save();
    }

    public function delete(int $id)
    {
        $study_class = $this->findById($id);
        return $study_class->delete();
    }

    public function active(int $id, string $value)
    {
        $study_class = $this->findById($id);
        if (!$study_class)
            return response()->json( array('type' => 'error', 'text' => __('Something went wrong during the process.')) );
        $study_class->active = ($value == 'true') ? 1 : 0;
        $study_class->save();
        if ($value == 'true')
            return response()->json( array('type' => 'success', 'text' => __('Record activated successfully.')) );
        return response()->json( array('type' => 'success', 'text' => __('Record deactivated successfully.')) );
    }

    public function getActiveRecords()
    {
        return StudyClass::withTranslation()
            ->where('active', 1)
            ->get();
    }

}
