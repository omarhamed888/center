<?php

namespace App\Livewire;

use Livewire\Component;
use App\Models\ExamEnrollment;
use App\Models\StudentGroup;
use App\Repositories\DBExamGradesRepository;

class ExamDetails extends Component
{
    public $examId = null;
    public $examDetails = null;
    public $students = [];
    public $test_id;
    public $grades = [];
    public $student_ids = [];
    protected $examGradeRepository;
    public function __construct()
    {
        $this->examGradeRepository = app(DBExamGradesRepository::class);
    }

    public function getExamDetails($examId)
    {
        $this->examDetails = ExamEnrollment::with('academic_year', 'teacher', 'subject', 'group')
                            ->find($examId);

        if ($this->examDetails && $this->examDetails->group) {
            $this->students = StudentGroup::where('group_id', $this->examDetails->group->id)
                            ->with('student')
                            ->get();

            $this->student_ids = StudentGroup::where('group_id', $this->examDetails->group->id)
                            ->pluck('student_id')
                            ->toArray();


            $this->test_id = $this->examDetails->id;
        }
    }

    public function render()
    {
        $exams = ExamEnrollment::all();
        return view('livewire.exam-details', compact('exams'));
    }
}
