<?php

namespace App\Livewire\Admin\GradeSystem;

use Livewire\Component;
use Illuminate\Contracts\View\View;
use Illuminate\Support\Facades\App;
use App\RepositoryInterface\ExamEnrollmentInterface;
use App\RepositoryInterface\GradeRepositoryInterface;

class CreateEditGrade extends Component
{
    protected $examRepository;
    protected $gradeSettingsRepository;
    protected $examEnrollmentGradesRepository;
    public $exams, $grades;
    public $exam = null;
    public $exam_id = null;
    public $final_grade = null;
    public $grading_type = null;
    public $inputs = [];
    public $selectedGrades = [];

    public function __construct()
    {
        $this->examRepository = App(ExamEnrollmentInterface::class);
        $this->gradeSettingsRepository = app::make('GradeSettingsCrudRepository');
        $this->examEnrollmentGradesRepository = App(GradeRepositoryInterface::class);
    }

    public function mount($exam_id = null)
    {
        $this->grades = $this->gradeSettingsRepository->getActiveRecords();
        $this->exams = $this->examEnrollmentGradesRepository->getExamsHaveNoGrades($exam_id);

        if ($exam_id) {
            $this->exam_id = $exam_id;
            $this->getExamData();

            foreach ($this->exam->exame_enrollment_grades as $key => $grade) {
                $this->inputs[] = [
                    'grade_id'  => $grade->grade_settings_id,
                    'min_value' => $grade->min_value,
                    'max_value' => $grade->max_value,
                    'color'     => $grade->grade_settings->color,
                ];
            }
        } else {
            $this->inputs[] = ['grade_id' => '', 'min_value' => '', 'max_value' => '', 'color' => '#008000'];
        }
    }

    public function getExamData()
    {
        $this->resetComponentData();
        if ($this->exam_id) {
            $this->exam = $this->examRepository->findById($this->exam_id);
        }
        if ($this->exam) {
            $this->final_grade = $this->exam->final_grade;
            $this->grading_type = $this->exam->grading_type;
        }
    }

    public function addInput()
    {
        $this->inputs[] = ['grade_id' => '', 'min_value' => '', 'max_value' => '', 'color' => '#008000'];
    }

    public function removeInput($key)
    {
        unset($this->inputs[$key]);
        $this->inputs = array_values($this->inputs);
    }

    public function getAvailableGrades()
    {
        $this->selectedGrades = array_column($this->inputs, 'grade_id');
        return collect($this->grades)->reject(fn($grade) => in_array($grade['id'], $this->selectedGrades));
    }

    public function resetComponentData()
    {
        $this->reset(['final_grade', 'grading_type', 'exam']);
    }

    public function render(): View
    {
        return view('admin.livewire.grade-system.create-edit-grade', [
            'availableGrades' => $this->getAvailableGrades(),
        ]);
    }
}
