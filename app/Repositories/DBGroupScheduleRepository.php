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

    public function getGroupsHaveNoSchedules($group_id = null, $subject_id = null)
    {
        $currentAcademicYearId = getCurrentAcademicYear();

        $groups = Group::with(['groupTeacherSubjects' => function ($query) use ($subject_id, $group_id) {
            if ($subject_id) {
                $query->where('subject_id', $subject_id)
                    ->whereDoesntHave('group_schedule');
            } else {
                $query->whereDoesntHave('group_schedule', function ($scheduleQuery) use ($group_id) {
                        $scheduleQuery->where('group_id', $group_id); 
                    });
            }
        }, 'study_class', 'classroom'])
        ->where('academic_year_id', $currentAcademicYearId);

        if ($group_id) {
            $groups->where('id', $group_id);
        }

        return $groups->get();
    }

    public function getAll()
    {
        return GroupSchedule::with([
                'group',
                'group.study_class',
                'group.classroom',
                'subject',
                'groupTeacherSubjects.subject',
                'groupTeacherSubjects.teacher',
            ])
            ->whereHas('group')
            ->groupBy(['group_id', 'subject_id'])
            ->get()
            ->map(function ($schedule) {
                $schedule->subject_name = $schedule->subject_name;
                $schedule->teacher_name = $schedule->teacher_name;
                return $schedule;
            });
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
        return [$request['group_id'], $request['subject_id']];
    }

    public function findById($id)
    {
        return Group::withTranslation()
            ->where('id', $id)
            ->whereHas('group_schedule')
            ->with(['group_schedule'])
            ->first();
    }

    public function update(int $group_id, int $subject_id, array $request)
    {
        $this->delete($group_id, $subject_id);
        return $this->create($request);
    }

    public function delete(int $group_id, int $subject_id)
    {
        $data = $this->findById($group_id);
        return $data->group_schedule()->where('subject_id', $subject_id)->delete();
    }

}
