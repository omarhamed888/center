<?php

namespace App\Repositories;
use App\RepositoryInterface\CrudRepositoryInterface;
use App\Models\Group;

class DBGroupsRepository implements CrudRepositoryInterface
{
    public function getAll()
    {
        return Group::withTranslation()
            ->with([
                'teacher', 
                'group_schedule',
                'academic_year',
                'subject' => function ($query) {
                    $query->withTranslation();
                },
                'classroom' => function ($query) {
                    $query->withTranslation();
                },
                'study_class' => function ($query) {
                    $query->withTranslation();
                }
            ])
            ->get();
    }

    public function create(array $request)
    {
        $locale = getDefaultLanguageCode();
        $request[$locale] = [
            'name' => $request['name']
        ];
        return Group::create($request);
    }

    public function findById($id, $locale = null)
    {
        return Group::withTranslation($locale)
            ->with([
                'teacher', 
                'group_schedule',
                'academic_year',
                'subject' => function ($query) {
                    $query->withTranslation();
                },
                'classroom' => function ($query) {
                    $query->withTranslation();
                },
                'study_class' => function ($query) {
                    $query->withTranslation();
                }
            ])
            ->findOrFail($id);
    }

    public function update(int $id, array $request)
    {
        $group = $this->findById($id);
        $group->translateOrNew()->name = $request['name'];
        foreach ($request as $field => $value)
            $group->$field = $value;
        return $group->save();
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
        return Group::withTranslation()
            ->where('active', 1)
            ->with([
                'teacher', 
                'group_schedule',
                'academic_year',
                'subject' => function ($query) {
                    $query->withTranslation();
                },
                'classroom' => function ($query) {
                    $query->withTranslation();
                },
                'study_class' => function ($query) {
                    $query->withTranslation();
                }
            ])
            ->get();
    }

}
