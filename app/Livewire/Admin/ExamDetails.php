<?php

namespace App\Livewire\Admin;

use App\Authorization\Exceptions\NestAuthorizationSessionRejected;
use App\Identity\Exceptions\IdentityServiceUnavailable;
use App\Models\ExamEnrollment;
use App\Models\ExamGrades;
use App\Models\StudentGroup;
use App\NestApi\NestExamsAdminBridge;
use App\Repositories\DBExamEnrollmentRepository;
use App\Repositories\DBExamGradesRepository;
use Livewire\Component;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;

class ExamDetails extends Component
{
    use NestExamsAdminBridge;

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
        if ($this->nestExamsEnabled()) {
            $this->examData = collect();
        } else {
            $this->examData = $this->examGradeRepository->getExams($examId)->get();
        }

        if ($examId) {
            $this->isUpdated = true;
            $this->test_id = $examId;
            $this->getExamDetails($examId);
        }
    }

    public function getExamDetails($examId)
    {
        if ($this->nestExamsEnabled()) {
            return $this->loadNestExamDetails((string) $examId);
        }

        $this->examDetails = ExamEnrollment::with('academic_year', 'teacher', 'subject', 'group')->find($examId);

        if (! $this->examDetails?->group) {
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
                if (! isset($this->attend[$studentId])) {
                    $this->attend[$studentId] = true;
                }
            }

            $this->final_grade = $this->examDetails->final_grade;
        }
    }

    protected function loadNestExamDetails(string $examId): void
    {
        try {
            $payload = $this->nestExamGradesShow(request(), $examId);
        } catch (NestAuthorizationSessionRejected) {
            abort(401, 'Unauthenticated.');
        } catch (HttpExceptionInterface $e) {
            throw $e;
        } catch (IdentityServiceUnavailable) {
            abort(503);
        }

        $groupId = $payload['group_id'] ?? null;
        if ($groupId === null || $groupId === '') {
            $this->examDetails = null;
            $this->students = [];
            $this->student_ids = [];

            $this->alertMessage(__('Cannot enter grades because the exam group no longer exists.'), 'error');

            return;
        }

        $this->examDetails = (object) [
            'id' => (string) ($payload['test_id'] ?? $examId),
            'name' => is_string($payload['name'] ?? null) ? $payload['name'] : '',
            'test_date' => is_string($payload['test_date'] ?? null) ? $payload['test_date'] : '',
            'final_grade' => isset($payload['final_grade']) ? $payload['final_grade'] + 0 : 0,
            'teacher' => (object) [
                'name' => isset($payload['teacher_id']) ? (string) $payload['teacher_id'] : null,
            ],
            'subject' => (object) [
                'name' => isset($payload['subject_id']) ? (string) $payload['subject_id'] : null,
            ],
            'group' => (object) [
                'id' => (string) $groupId,
                'name' => (string) $groupId,
                'academic_year_id' => isset($payload['academic_year_id'])
                    ? (string) $payload['academic_year_id']
                    : null,
            ],
        ];

        $this->testName = $this->examDetails->name;
        $this->test_id = $this->examDetails->id;
        $this->final_grade = $this->examDetails->final_grade;
        $this->grades = [];
        $this->attend = [];
        $this->student_ids = [];
        $students = [];

        $roster = is_array($payload['students'] ?? null) ? $payload['students'] : [];
        foreach ($roster as $row) {
            if (! is_array($row) || ! isset($row['student_id'])) {
                continue;
            }
            $studentId = (string) $row['student_id'];
            $this->student_ids[] = $studentId;
            $this->grades[$studentId] = array_key_exists('grade', $row) ? $row['grade'] : null;
            $this->attend[$studentId] = array_key_exists('attend', $row)
                ? (bool) $row['attend']
                : true;
            $students[] = (object) [
                'student_id' => $studentId,
                'student' => (object) [
                    'id' => $studentId,
                    'name' => is_string($row['student_name'] ?? null) ? $row['student_name'] : null,
                    'code' => is_string($row['student_code'] ?? null) ? $row['student_code'] : null,
                ],
            ];
        }

        $this->students = collect($students);

        foreach ($this->student_ids as $studentId) {
            if (! isset($this->attend[$studentId])) {
                $this->attend[$studentId] = true;
            }
        }
    }

    public function toggleAttendance($studentId)
    {
        if (! $this->attend[$studentId]) {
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
        if ($this->nestExamsEnabled()) {
            $exams = $this->isUpdated
                ? collect([(object) [
                    'id' => $this->test_id,
                    'name' => $this->testName,
                ]])
                : $this->nestExamGradesSelectableExams(request());
        } else {
            $exams = ExamEnrollment::whereHas('group')->doesntHave('student_grade')->get();
        }

        return view('admin.livewire.exam-details', [
            'exams' => $exams,
            'selectedTestId' => $this->test_id,
        ]);
    }
}
