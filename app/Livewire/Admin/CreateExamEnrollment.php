<?php

namespace App\Livewire\Admin;

use Livewire\Component;
use App\Models\Group;
use App\Models\Subject;
use App\Models\ExamEnrollment;
use Livewire\WithFileUploads;
use App\RepositoryInterface\ExamEnrollmentInterface;

class CreateExamEnrollment extends Component
{
    use WithFileUploads;

    public $groups = [];
    public $subjects = [];
    public $group_id;
    public $subject_id;
    public $name;
    public $test_date;
    public $image;
    public $examEnrollmentId;
    public $existingImage;
    private $examEnrollmentRepository;

    public function __construct()
    {
        $this->examEnrollmentRepository = app(ExamEnrollmentInterface::class);
    }

    public function mount($examEnrollmentId = null)
    {
        $this->groups = $this->examEnrollmentRepository->getGroupsWithStudents();

        if ($examEnrollmentId) {
            $this->examEnrollmentId = $examEnrollmentId;
            $examEnrollment = ExamEnrollment::findOrFail($examEnrollmentId);

            $this->group_id = $examEnrollment->group_id;
            $this->subject_id = $examEnrollment->subject_id;
            $this->name = $examEnrollment->name;
            $this->test_date = $examEnrollment->test_date;
            $this->existingImage = $examEnrollment->image;

            $this->fetchSubjects($this->group_id);
        }
    }

    public function fetchSubjects($value)
    {
        $group = Group::with('groupTeacherSubjects')->find($value);
        if ($group) {
            $this->subjects = $group->groupTeacherSubjects()->whereHas('grades')->get();
        } else {
            $this->subjects = [];
        }
    }

    public function render()
    {
        $this->dispatch('iniDropify');
        return view('admin.livewire.create-exam-enrollment');
    }
}