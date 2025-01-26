<?php

namespace App\Repositories;
use App\RepositoryInterface\GroupScheduleInterface;
use Illuminate\Support\Facades\App;
use App\Models\GroupSchedule;
use App\Models\GroupSubject;
use App\Models\Group;
use DB;

class DBGroupScheduleRepository implements GroupScheduleInterface
{
    private $groupRepository;

    public function __construct()
    {
        $this->groupRepository = App::make('GroupsCrudRepository');
    }

    public function getGroupsHaveNoSchedules($group_id = null)
    {
        $data = DB::table('group_subjects')
            ->join('groups', 'groups.id', '=', 'group_subjects.group_id')
            ->join('subjects', 'subjects.id', '=', 'group_subjects.subject_id')
            ->whereColumn('groups.academic_year_id', 'group_subjects.academic_year_id')
            ->whereNotExists(function ($query) {
                $query->select(DB::raw(1))
                    ->from('group_schedules')
                    ->whereColumn('group_schedules.group_id', 'group_subjects.group_id');
            })
            ->select('groups.id', 'groups.name', 'subject.name as subject_name')
            ->distinct();
        if ($group_id)
            $data->orWhere('id', $group_id);
        return $data->get();;
        /*$data = Group::withTranslation()
            ->with([
                'group_schedule', 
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
            ->whereHas('subjects')
            ->whereDoesntHave('group_schedule');
        if ($group_id)
            $data->orWhere('id', $group_id);
        return $data->get();*/
    }

    public function getAll()
    {
        return GroupSchedule::with([
                'group',
                'group.study_class',
                'group.classroom',
                'subject',
                'subject.teacher'
            ])
            ->groupBy(['group_id', 'subject_id'])
            ->get();
    }

    public function create(array $request)
    {
        foreach ($request['time_slots'] as $key => $value) {
            $data = [
                'group_id'    => $request['group_id'],
                'subject_id'  => $request['subject_id'],
                'day_of_week' => $value['day_of_week'],
                'start_time'  => $value['start_time'],
                'end_time'    => $value['end_time']
            ];
            GroupSchedule::create($data);
        }
        return $request['group_id'];
    }

    public function findById($id)
    {
        return Group::withTranslation()
            ->where('id', $id)
            ->whereHas('group_schedule')
            ->with(['group_schedule'])
            ->first();
    }

    public function update(int $id, array $request)
    {
        $this->delete($id);
        return $this->create($request);
    }

    public function delete(int $id)
    {
        $data = $this->findById($id);
        return $data->group_schedule()->delete();
    }

}
