<?php

namespace App\Repositories;
use App\RepositoryInterface\CrudRepositoryInterface;
use App\Models\StudentBehavior;

class DBStudentBehaviorsRepository implements CrudRepositoryInterface
{
    public function getAll()
    {
        return StudentBehavior::withTranslation()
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
        return StudentBehavior::create($data);
    }

    public function findById($id, $locale = null)
    {
        return StudentBehavior::withTranslation($locale)->findOrFail($id);
    }

    public function update(int $id, array $request)
    {
        $studentBehavior = $this->findById($id, $request['locale']);
        $studentBehavior->translateOrNew($request['locale'])->name = $request['name'];
        $studentBehavior->color = $request['color'];
        return $studentBehavior->save();
    }

    public function delete(int $id)
    {
        $region = $this->findById($id);
        return $region->delete();
    }

    public function active(int $id, string $value)
    {
        $region = $this->findById($id);
        if (!$region)
            return response()->json( array('type' => 'error', 'text' => __('Something went wrong during the process.')) );
        $region->active = ($value == 'true') ? 1 : 0;
        $region->save();
        if ($value == 'true')
            return response()->json( array('type' => 'success', 'text' => __('Record activated successfully.')) );
        return response()->json( array('type' => 'success', 'text' => __('Record deactivated successfully.')) );
    }

    public function getActiveRecords()
    {
        return StudentBehavior::withTranslation()
            ->where('active', 1)
            ->get();
    }

}
