<?php

namespace App\Repositories;
use App\RepositoryInterface\GroupScheduleInterface;
use Illuminate\Support\Facades\App;
use App\Models\GroupSchedule;
use App\Models\Group;

class DBGroupScheduleRepository implements GroupScheduleInterface
{
    private $groupRepository;

    public function __construct()
    {
        $this->groupRepository = App::make('GroupsCrudRepository');
    }

    public function getGroupsHaveNoSchedules($group_id = null)
    {
        $data = Group::withTranslation()
            ->with([
                'group_schedule', 
                'teacher', 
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
            ->whereDoesntHave('group_schedule');
        if ($group_id)
            $data->orWhere('id', $group_id);
        return $data->get();
    }

    public function getAll()
    {
        return Group::withTranslation()
            ->whereHas('group_schedule')
            ->with([
                'group_schedule', 
                'teacher', 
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
        foreach ($request['time_slots'] as $key => $value) {
            $data = [
                'group_id'    => $request['group_id'],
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
