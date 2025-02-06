<?php

namespace App\Livewire\Admin;

use Livewire\Component;
use Livewire\Attributes\On;
use Illuminate\Contracts\View\View;
use App\RepositoryInterface\GroupSessionInterface;
use App\Models\Group;
use App\Models\Subject;

class CreateGroupSession extends Component
{
    public $group_id;
    public $start_date;
    public $start_time;
    public $groups;
    public $subjects = [];
    public $subject_id;
    public $teacher_id;

    private $groupSessionRepository;

    public function __construct()
    {
        $this->groupSessionRepository = app(GroupSessionInterface::class);
    }

    public function mount()
    {
        $this->groups = $this->groupSessionRepository->getGroupsWithStudents();

        $this->fetchSubjects($this->group_id);
    }

    public function fetchSubjects($value)
    {
        $group = Group::with(['groupTeacherSubjects.subject.schedules'])->find($value);

        if ($group) {
            $this->subjects = $group->groupTeacherSubjects->filter(function ($groupTeacherSubject) {
                return $groupTeacherSubject->subject->schedules->isNotEmpty();
            });
        } else {
            $this->subjects = [];
        }
    }

    public function render(): View
    {
        $this->dispatch('refreshDateTimePicker');
        return view('admin.livewire.create-group-session');
    }
}
