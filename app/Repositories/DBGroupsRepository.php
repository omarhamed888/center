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
                'academic_year' => function ($query) {
                    $query->withTranslation();
                },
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
        $request['payment_teacher'] = $request['payment_teacher'] ?? 0;
        return Group::create($request);
    }

    public function findById($id, $locale = null)
    {
        return Group::withTranslation($locale)
            ->with([
                'teacher', 
                'group_schedule',
                'academic_year' => function ($query) {
                    $query->withTranslation();
                },
                'subject' => function ($query) {
                    $query->withTranslation();
                },
                'classroom' => function ($query) {
                    $query->withTranslation();
                },
                'study_class' => function ($query) {
                    $query->withTranslation();
                },
                'student_transactions' => function ($q) {
                    $q->join('groups', 'student_transactions.group_id', '=', 'groups.id')
                        ->whereColumn('student_transactions.academic_year_id', 'groups.academic_year_id');
                }
            ])
            ->withCount(['student_group' => function ($q) {
                $q->whereColumn('student_groups.academic_year_id', 'groups.academic_year_id');
            }])
            ->findOrFail($id);
    }

    public function update(int $id, array $request)
    {
        $group = $this->findById($id);
        $group->translateOrNew()->name = $request['name'];
        $request['payment_teacher'] = isset($request['payment_teacher']) && $request['payment_teacher'] !== '' ? $request['payment_teacher'] : 0;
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
                'academic_year' => function ($query) {
                    $query->withTranslation();
                },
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
