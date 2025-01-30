<?php

namespace App\Livewire\Admin\GradeSystem;

use Livewire\Component;
use Livewire\Attributes\On;
use Illuminate\Contracts\View\View;
use Illuminate\Support\Facades\App;
use App\RepositoryInterface\GradeRepositoryInterface;

class CreateEditGrade extends Component
{
    protected $subjectRepository;
    protected $gradeRepository;
    public $subjects;
    public $subject = null;
    public $subject_id = null;
    public $final_grade = null;
    public $grading_type = null;
    public $inputs;

    public function __construct()
    {
        $this->subjectRepository = App::make('SubjectCrudRepository');
        $this->gradeRepository = app(GradeRepositoryInterface::class);
    }

    public function mount($subject_id = null)
    {
        if ($subject_id) {
            $this->subject_id = $subject_id;
            $this->getSubjectData();
            foreach ($this->subject->grades as $key => $grade) {
                if ($key == 0) {
                    $this->fill([
                        'inputs' => collect([['name' => $grade->name, 'min_value' => $grade->min_value, 'max_value' => $grade->max_value, 'color' => $grade->color]]),
                    ]);
                } else {
                    $this->inputs->push(['name' => $grade->name, 'min_value' => $grade->min_value, 'max_value' => $grade->max_value, 'color' => $grade->color]);
                }
                $this->dispatch('addItem', ['key' => $key+1, 'color' => $grade->color]);
            }
            $this->subjects = $this->gradeRepository->getSubjectsHaveNoGrades($subject_id);
        } else {
            $this->fill([
                'inputs' => collect([['name' => '', 'min_value' => '', 'max_value' => '', 'color' => '#008000']]),
            ]);
            $this->dispatch('addItem', ['key' => 1, 'color' => '#008000']);
            $this->subjects = $this->gradeRepository->getSubjectsHaveNoGrades();
        }
    }

    public function getSubjectData()
    {
        $this->resetComponentData();
        if ($this->subject_id)
            $this->subject = $this->subjectRepository->findById($this->subject_id);
        if ($this->subject) {
            $this->final_grade = $this->subject->final_grade;
            $this->grading_type = $this->subject->grading_type;
        }
    }

    public function resetComponentData()
    {
        $this->reset(['final_grade', 'grading_type', 'subject']);
    }

    public function addInput()
    {
        $this->inputs->push(['name' => '', 'min_value' => '', 'max_value' => '', 'color' =>'#008000']);
        $this->dispatch('addItem', ['key' => count($this->inputs), 'color' => '#008000']);
    }

    public function removeInput($key)
    {
        $this->inputs->pull($key);
        $this->inputs = $this->inputs->values();
        foreach ($this->inputs as $key => $value)
            $this->dispatch('addItem', ['key' => $key+1, 'color' => $value['color']]);
    }

    public function render(): View
    {
        return view('admin.livewire.grade-system.create-edit-grade');
    }
}
