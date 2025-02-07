<?php

namespace App\Livewire\Admin;

use Livewire\Component;
use Livewire\Attributes\On;
use Illuminate\Contracts\View\View;
use App\RepositoryInterface\GroupSessionInterface;
use App\Models\Group;
use App\Models\Subject;
use App\Models\GroupTeacherSubject;
use App\Models\GroupSchedule;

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
    }

    public function fetchSubjects($groupId)
    {
        $this->group_id = $groupId;

        $this->subjects = GroupTeacherSubject::where('group_id', $groupId)
            ->whereHas('subject.schedules', function ($query) use ($groupId) {
                $query->where('academic_year_id', getCurrentAcademicYear())
                    ->where('group_id', $groupId);
            })
            ->with(['subject', 'teacher'])
            ->get()
            ->map(function ($groupTeacherSubject) {
                return [
                    'subject_id' => $groupTeacherSubject->subject_id,
                    'subject' => $groupTeacherSubject->subject,
                    'teacher' => $groupTeacherSubject->teacher,
                ];
            })
            ->toArray();
    }

    public function render(): View
    {
        $this->dispatch('refreshDateTimePicker');
        return view('admin.livewire.create-group-session');
    }
}