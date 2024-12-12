<?php

namespace App\Livewire\Admin;

use Livewire\Component;
use Livewire\Attributes\On;
use Illuminate\Contracts\View\View;
use Illuminate\Support\Facades\App;
use App\RepositoryInterface\GroupScheduleInterface;

class CreateEditGroupSchedule extends Component
{
    /*
    public $group_id = null;
    public $final_grade = null;
    public $grading_type = null;*/

    protected $groupRepository;
    protected $groupScheduleRepository;
    public $groups;
    public $group = null;
    public $inputs;

    public function __construct()
    {
        $this->groupRepository = App::make('GroupsCrudRepository');
        $this->groupScheduleRepository = app(GroupScheduleInterface::class);
    }

    public function mount($group_id = null)
    {
        if ($group_id) {
            $this->group_id = $group_id;
            $this->getSubjectData();
            foreach ($this->group->grades as $key => $grade) {
                if ($key == 0) {
                    $this->fill([
                        'inputs' => collect([['day_of_week' => $grade->name, 'start_time' => $grade->min_value, 'end_time' => $grade->max_value]]),
                    ]);
                } else {
                    $this->inputs->push(['day_of_week' => $grade->name, 'start_time' => $grade->min_value, 'end_time' => $grade->max_value]);
                }
                $this->dispatch('addItem', ['key' => $key+1/*, 'start_time' => $grade->color, 'end_time' => $grade->color*/]);
            }
            $this->groups = $this->groupScheduleRepository->getGroupsHaveNoSchedules($group_id);
        } else {
            $this->fill([
                'inputs' => collect([['day_of_week' => '', 'start_time' => '', 'end_time' => '']]),
            ]);
            $this->groups = $this->groupScheduleRepository->getGroupsHaveNoSchedules();
        }
    }

    public function getGroupData()
    {
        $this->resetComponentData();
        if ($this->group_id)
            $this->group = $this->groupRepository->findById($this->group_id);
        /*if ($this->group) {
            $this->final_grade = $this->group->final_grade;
            $this->grading_type = $this->group->grading_type;
        }*/
    }

    public function resetComponentData()
    {
        $this->reset(['group']);
    }

    public function addInput()
    {
        dd($this->inputs);
        $this->inputs->push(['day_of_week' => '', 'start_time' => '', 'end_time' => '']);
        $this->dispatch('addItem', ['key' => count($this->inputs)/*, 'start_time' => null, 'end_time' => null*/]);
    }

    public function removeInput($key)
    {
        $this->inputs->pull($key);
        $this->inputs = $this->inputs->values();
        foreach ($this->inputs as $key => $value)
            $this->dispatch('addItem', ['key' => $key+1/*, 'start_time' => $value['start_time'], 'end_time' => $value['end_time']*/]);
    }

    #[On('setTime')]
    public function setTime($key, $name, $value)
    {
        $this->inputs[0] = collect($this->inputs[0]);
        $this->inputs[0]->put($name, $value);
    }

    public function render(): View
    {
        return view('admin.livewire.create-edit-group-schedule');
    }
}
