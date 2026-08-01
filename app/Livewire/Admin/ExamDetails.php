<?php

namespace App\Livewire\Admin;

use Livewire\Component;
use App\Models\ExamEnrollment;
use App\Models\StudentGroup;
use App\Models\ExamGrades;
use App\Repositories\DBExamGradesRepository;
use App\Repositories\DBExamEnrollmentRepository;

class ExamDetails extends Component
{
    public $examId = null;
    public $examDetails = null;
    public $students = [];
    public $test_id;
    public $testName = null;
    public $grades = [];
    public $student_ids = [];
    public $isUpdated = false;
    public $examData;
    public $final_grade;
    public $attend = [];

    protected $examGradeRepository, $examEnrollmentRepository;

    public function __construct()
    {
        $this->examGradeRepository = app(DBExamGradesRepository::class);
        $this->examEnrollmentRepository = app(DBExamEnrollmentRepository::class);
    }

    public function mount($examId = null)
    {
        $this->examData = $this->examGradeRepository->getExams($examId)->get();

        if ($examId) {
            $this->isUpdated = true;
            $this->test_id = $examId;
            $this->getExamDetails($examId);
        }
    }

    public function getExamDetails($examId)
    {
        $this->examDetails = ExamEnrollment::with('academic_year', 'teacher', 'subject', 'group')->find($examId);

        if (!$this->examDetails?->group) {
            $this->examDetails = null;
            $this->students = [];
            $this->student_ids = [];

            return $this->alertMessage(__('Cannot enter grades because the exam group no longer exists.'), 'error');
        }

        if ($this->examDetails) {
            $this->testName = $this->examDetails->name;

            $this->students = StudentGroup::where('group_id', $this->examDetails->group->id)
                ->where('academic_year_id', $this->examDetails->group->academic_year_id)
                ->join('students', 'student_groups.student_id', '=', 'students.id')
                ->orderBy('students.name', 'asc')
                ->select('student_groups.*')
                ->with('student')
                ->get();

            $this->student_ids = $this->students->pluck('student_id')->toArray();

            $this->test_id = $this->examDetails->id;

            $examGrades = ExamGrades::where('test_id', $examId)->get();
            $this->grades = [];
            $this->attend = [];

            foreach ($examGrades as $examGrade) {
                $this->grades[$examGrade->student_id] = $examGrade->grade;
                $this->attend[$examGrade->student_id] = $examGrade->attend;
            }

            foreach ($this->student_ids as $studentId) {
                if (!isset($this->attend[$studentId])) {
                    $this->attend[$studentId] = true;
                }
            }

            $this->final_grade = $this->examDetails->final_grade;
        }
    }

    public function toggleAttendance($studentId)
    {
        if (!$this->attend[$studentId]) {
            $this->grades[$studentId] = null;
        }
    }

    public function checkMaxGrade($studentId)
    {
        if ($this->grades[$studentId] > $this->final_grade) {
            $this->grades[$studentId] = $this->final_grade;
            return $this->alertMessage(__('Final Grade Is ') . $this->final_grade . __(' You Can\'t Exceed This Grade'), 'error');
        }
    }

    public function alertMessage($message, $type)
    {
        $this->dispatch(
            'alert',
            ['type' => $type,  'message' => $message]
        );
    }

    public function render()
    {
        $exams = ExamEnrollment::whereHas('group')->doesntHave('student_grade')->get();

        return view('admin.livewire.exam-details', [
            'exams' => $exams,
            'selectedTestId' => $this->test_id,
        ]);
    }
}
