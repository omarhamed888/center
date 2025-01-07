<?php

namespace App\Livewire\Admin;

use Livewire\Component;
use App\Models\ExamEnrollment;
use App\Models\StudentGroup;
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

        if ($this->examDetails && $this->examDetails->group) {
            $this->testName = $this->examDetails->name;

            $this->students = StudentGroup::where('group_id', $this->examDetails->group->id)->where('academic_year_id', $this->examDetails->group->academic_year_id)->with('student')->get();

            $this->student_ids = StudentGroup::where('group_id', $this->examDetails->group->id)->pluck('student_id')->toArray();

            $this->test_id = $this->examDetails->id;

            $gradesData = $this->examGradeRepository->getGradesForExam($examId);
            $this->grades = collect($gradesData)->mapWithKeys(function ($grade, $studentId) {
                return [$studentId => $grade];
            })->toArray();

            $this->final_grade = $this->examDetails->subject->final_grade;
        }
    }

    public function checkMaxGrade($studentId){
        if (!is_numeric($this->grades[$studentId])){
            $this->grades[$studentId] = 0;
            return $this->alertMessage( __('Grade should be numeric.'), 'error');
        }
        if($this->grades[$studentId] > $this->final_grade){
            $this->grades[$studentId] = $this->final_grade;
            return $this->alertMessage( __('Final Grade Is ').$this->final_grade. __(' You Can\'t Exceed This Grade'), 'error');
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
        $exams = ExamEnrollment::doesntHave('student_grade')->get();
        /*ExamEnrollment::whereDoesntHave('student_grade')
            ->orWhereHas('group', function ($query) {
                $query->whereExists(function ($subQuery) {
                    $subQuery->select(\DB::raw(1))
                             ->from('exam_grades')
                             ->join('groups', 'exam_grades.academic_year_id', '=', 'groups.academic_year_id')
                             ->whereColumn('exam_grades.test_id', 'exam_enrollments.id');
                });
            })
            ->get();*/

        return view('admin.livewire.exam-details', [
            'exams' => $exams,
            'selectedTestId' => $this->test_id,
        ]);
    }
}
