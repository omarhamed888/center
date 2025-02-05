<?php 

namespace App\Livewire\Admin;

use Livewire\Component;
use Livewire\Attributes\On;
use Illuminate\Contracts\View\View;
use Illuminate\Support\Facades\App;
use App\Models\GroupTeacherSubject;
use App\Models\Group;

class CreateEditGroupTeacherSubject extends Component
{
    protected $subjectRepository;
    protected $teacherRepository;
    public $subjects;
    public $subject = null;
    public $subject_id = null;
    public $teachers;
    public $teacher = null;
    public $teacher_id = null;
    public $inputs;

    public function __construct()
    {
        $this->subjectRepository = App::make('SubjectCrudRepository');
        $this->teacherRepository = App::make('TeacherCrudRepository');
    }

    public function mount($groupId = null)
    {
        $this->subjects = $this->subjectRepository->getActiveRecords();
        $this->teachers = $this->teacherRepository->getActiveRecords();

        if ($groupId) {
            $group = Group::find($groupId);
            
            if ($group) {
                $academicYearId = $group->academic_year_id;

                $existingRecords = GroupTeacherSubject::where('group_id', $groupId)
                    ->where('academic_year_id', $academicYearId)
                    ->get();

                $this->inputs = $existingRecords->map(function ($record) {
                    return [
                        'subject_id' => $record->subject_id,
                        'teacher_id' => $record->teacher_id
                    ];
                })->toArray();
            } else {
                $this->inputs = [['subject_id' => '', 'teacher_id' => '']];
            }
        } else {
            $this->inputs = [['subject_id' => '', 'teacher_id' => '']];
        }
    }

    public function addInput()
    {
        $this->inputs[] = ['subject_id' => '', 'teacher_id' => ''];
        $this->dispatch('addItem', ['key' => count($this->inputs)]);
    }

    public function removeInput($key)
    {
        unset($this->inputs[$key]);
        $this->dispatch('refreshComponent');
    }

    #[On('refreshComponent')]
    public function refreshComponent()
    {
        $this->inputs = array_values($this->inputs);
    }

    public function filterSubjects($key)
    {
        $selectedSubjects = collect($this->inputs)
            ->pluck('subject_id')
            ->filter()
            ->values();

        $currentSubjectId = $this->inputs[$key]['subject_id'] ?? null;

        return $this->subjects->filter(function ($subject) use ($selectedSubjects, $currentSubjectId) {
            return !$selectedSubjects->contains($subject->id) || $subject->id == $currentSubjectId;
        });
    }

    public function render()
    {
        return view('admin.livewire.create-edit-group-teacher-subject');
    }
}