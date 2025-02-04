<?php

namespace App\Repositories;
use App\RepositoryInterface\CrudRepositoryInterface;
use App\Models\Group;
use App\Models\Subject;
use App\Models\GroupSubject;

class DBGroupsRepository implements CrudRepositoryInterface
{
    public function getAll()
    {
        return Group::withTranslation()
            ->with([ 
                'group_schedule',
                'academic_year' => function ($query) {
                    $query->withTranslation();
                },
                'subjects' => function ($query) {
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
        $group = Group::create($request);
        if (isset($request['subject_ids']) && is_array($request['subject_ids'])) {
            foreach ($request['subject_ids'] as $subject_id) {
                $subject = Subject::find($subject_id);

                if ($subject) {
                    GroupSubject::create([
                        'group_id' => $group->id,
                        'subject_id' => $subject_id,
                        'teacher_id' => $subject->teacher_id,
                        'academic_year_id' => $request['academic_year_id'],
                    ]);
                }
            }
        }
        return $group;
    }

    public function findById($id, $locale = null)
    {
        return Group::withTranslation($locale)
            ->with([ 
                'group_schedule',
                'academic_year' => function ($query) {
                    $query->withTranslation();
                },
                'subjects' => function ($query) {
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
        $group->update($request);
        if (isset($request['subject_ids']) && is_array($request['subject_ids'])) {
            GroupSubject::where('group_id', $group->id)->delete();

            foreach ($request['subject_ids'] as $subject_id) {
                $subject = Subject::find($subject_id);
    
                if ($subject) {
                    GroupSubject::create([
                        'group_id' => $group->id,
                        'subject_id' => $subject_id,
                        'teacher_id' => $subject->teacher_id,
                        'academic_year_id' => $group->academic_year_id,
                    ]);
                }
            }
        }
        return $group;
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
                'group_schedule',
                'academic_year' => function ($query) {
                    $query->withTranslation();
                },
                'subjects' => function ($query) {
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

    public function getActiveGroupsWithSchedule()
    {
        return Group::withTranslation()
            ->where('active', 1)
            ->whereHas('group_schedule')
            ->get();
    }
}
