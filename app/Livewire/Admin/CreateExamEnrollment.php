<?php

namespace App\Livewire\Admin;

use Livewire\Component;
use App\Models\Group;
use App\Models\Subject;
use App\Models\ExamEnrollment;
use Livewire\WithFileUploads;
use App\RepositoryInterface\ExamEnrollmentInterface;
use App\RepositoryInterface\GradeRepositoryInterface;
use Illuminate\Support\Facades\App;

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

    public $grades;
    public $final_grade;
    public $grading_type;
    public $inputs = [];
    public $selectedGrades = [];

    public function __construct()
    {
        $this->examEnrollmentRepository = app(ExamEnrollmentInterface::class);
        $this->gradeSettingsRepository = App::make('GradeSettingsCrudRepository');
    }

    public function mount($examEnrollmentId = null)
    {
        $this->groups = $this->examEnrollmentRepository->getGroupsWithStudents();
        $this->grades = $this->gradeSettingsRepository->getActiveRecords();

        if ($examEnrollmentId) {
            $this->examEnrollmentId = $examEnrollmentId;
            $examEnrollment = ExamEnrollment::findOrFail($examEnrollmentId);

            $this->group_id = $examEnrollment->group_id;
            $this->name = $examEnrollment->name;
            $this->test_date = $examEnrollment->test_date;
            $this->existingImage = $examEnrollment->image;
            $this->final_grade = $examEnrollment->final_grade;
            $this->grading_type = $examEnrollment->grading_type;

            $this->fetchSubjects($this->group_id);

            $this->subject_id = $examEnrollment->subject_id;

            foreach ($examEnrollment->exame_enrollment_grades as $key => $grade) {
                $this->inputs[] = [
                    'grade_id'  => $grade->grade_settings_id,
                    'min_value' => $grade->min_value,
                    'max_value' => $grade->max_value,
                    'color'     => optional($grade->grade_settings)->color ?? '#008000',
                ];
            }
        } else {
            $this->inputs[] = ['grade_id' => '', 'min_value' => '', 'max_value' => '', 'color' => '#008000'];
        }
    }

    public function fetchSubjects($value)
    {
        $this->reset(['subject_id']);

        if ($value) {
            $currentAcademicYear = getCurrentAcademicYear(); 

            $group = Group::with(['groupTeacherSubjects.subject' => function ($query) use ($currentAcademicYear) {
                $query->whereHas('groupTeacherSubjects', function ($subQuery) use ($currentAcademicYear) {
                    $subQuery->where('academic_year_id', $currentAcademicYear);
                });
            }])->find($value);

            if ($group) {
                $this->subjects = $group->groupTeacherSubjects->filter(function ($groupTeacherSubject) use ($currentAcademicYear) {
                    return $groupTeacherSubject->academic_year_id === $currentAcademicYear;
                })->map(function ($groupTeacherSubject) {
                    return $groupTeacherSubject->subject;
                })->filter();
            } else {
                $this->subjects = [];
            }
        } else {
            $this->subjects = [];
        }
    }

    public function addInput()
    {
        $this->inputs[] = [
            'grade_id' => '', 
            'min_value' => '', 
            'max_value' => '', 
            'color' => '#008000'
        ];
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

    public function render()
    {
        $this->dispatch('iniDropify');
        return view('admin.livewire.create-exam-enrollment', [
            'availableGrades' => $this->getAvailableGrades(),
        ]);
    }
}