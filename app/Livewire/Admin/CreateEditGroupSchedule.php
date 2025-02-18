<?php

namespace App\Livewire\Admin;

use Livewire\Component;
use Livewire\Attributes\On;
use Illuminate\Contracts\View\View;
use Illuminate\Support\Facades\App;
use App\RepositoryInterface\GroupScheduleInterface;
use App\Models\Subject;

class CreateEditGroupSchedule extends Component
{
    protected $groupRepository;
    protected $groupScheduleRepository;
    public $groups;
    public $subjects = [];
    public $group_id;
    public $subject_id = null;
    public $group = null;
    public $editMode = false;
    public $inputs;

    public function __construct()
    {
        $this->groupRepository = App::make('GroupsCrudRepository');
        $this->groupScheduleRepository = app(GroupScheduleInterface::class);
    }

    public function mount($group_id = null, $subject_id = null)
    {
        if ($group_id && $subject_id) {
            $this->editMode = true;
            $this->group_id = $group_id;
            $this->subject_id = $subject_id;
            $this->getGroupData();
            $schedules = $this->group
                ->group_schedule()
                ->where('subject_id', $subject_id)
                ->get();
                
            foreach ($schedules as $key => $schedule) {
                if ($key == 0) {
                    $this->fill([
                        'inputs' => collect([['day_of_week' => $schedule->day_of_week, 'start_time' => $schedule->start_time, 'end_time' => $schedule->end_time, 'schedule_id' => $schedule->id]]),
                    ]);
                } else {
                    $this->inputs->push(['day_of_week' => $schedule->day_of_week, 'start_time' => $schedule->start_time, 'end_time' => $schedule->end_time, 'schedule_id' => $schedule->id]);
                }
                $this->dispatch('addItem', ['key' => $key+1]);
            }
            $this->groups = $this->groupScheduleRepository->getGroupsHaveNoSchedules($group_id, $this->subject_id);
        } else {
            $this->addInput();
            $this->groups = $this->groupScheduleRepository->getGroupsHaveNoSchedules();
        }
    }

    public function getGroupData()
    {
        if (!$this->editMode)
            $this->resetComponentData();

        if ($this->group_id) {
            $this->group = $this->groupScheduleRepository->getGroupsHaveNoSchedules($this->group_id, $this->subject_id)->first();

            if ($this->group) {
                $currentAcademicYear = getCurrentAcademicYear();

                if ($currentAcademicYear) {
                    $query = Subject::whereHas('groupTeacherSubjects', function ($query) use ($currentAcademicYear) {
                        $query->where('academic_year_id', $currentAcademicYear)
                            ->where('group_id', $this->group->id);
                    });

                    if ($this->editMode && $this->subject_id) {
                        $query->where('id', $this->subject_id);
                    } else {
                        $query->whereDoesntHave('schedules', function ($query) {
                            $query->where('group_id', $this->group->id);
                        });
                    }

                    $this->subjects = $query->with(['groupTeacherSubjects' => function ($query) use ($currentAcademicYear) {
                        $query->where('academic_year_id', $currentAcademicYear)
                            ->with('teacher');
                    }])
                    ->get()
                    ->map(function ($subject) use ($currentAcademicYear) {
                        $teacherNames = $subject->groupTeacherSubjects
                            ->where('group_id', $this->group->id)
                            ->where('academic_year_id', $currentAcademicYear)
                            ->pluck('teacher.name')
                            ->unique()
                            ->implode(', ');

                        $subject->teacher_names = $teacherNames;

                        return $subject;
                    })
                    ->toArray();
                } else {
                    $this->subjects = [];
                }
            } else {
                $this->subjects = [];
            }
        }
    }

    public function resetComponentData()
    {
        $this->reset(['group', 'subject_id']);
    }

    public function addInput()
    {
        if ( empty($this->inputs) ) {
            $this->fill([
                'inputs' => collect([['day_of_week' => '', 'start_time' => '', 'end_time' => '', 'schedule_id' => null]]),
            ]);
        } else {
            $this->inputs->push(['day_of_week' => '', 'start_time' => '', 'end_time' => '', 'schedule_id' => null]);
        }
        $this->dispatch('addItem', ['key' => count($this->inputs)]);
    }

    public function removeInput($key)
    {
        $this->inputs->pull($key);
        $this->inputs = $this->inputs->values();
        foreach ($this->inputs as $key => $value)
            $this->dispatch('addItem', ['key' => $key+1]);
    }

    #[On('setTime')]
    public function setTime($key, $name, $value)
    {
        return $this->inputs = $this->inputs->transform(function ($item, $itemKey) use ($key, $name, $value) {
            if ($itemKey == $key) 
                $item[$name] = $value;
            return $item;
        });
    }

    public function render(): View
    {
        return view('admin.livewire.create-edit-group-schedule');
    }
}
