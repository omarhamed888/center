<?php

namespace App\Repositories;
use App\RepositoryInterface\GradeRepositoryInterface;
use Illuminate\Support\Facades\App;
use App\Models\ExamEnrollmentGrades;
use App\Models\Subject;
use App\Models\ExamEnrollment;
use App\RepositoryInterface\ExamEnrollmentInterface;

class DBExamEnrollmentGradesRepository implements GradeRepositoryInterface
{
    private $examRepository;

    public function __construct()
    {
        $this->examRepository = App(ExamEnrollmentInterface::class);
    }

    public function getExamsHaveNoGrades($exam_id = null)
    {
        $data = ExamEnrollment::with(['group', 'academic_year', 'teacher', 'subject'])
            ->whereDoesntHave('student_grade');

        if ($exam_id) {
            $data->orWhere('id', $exam_id);
        }

        return $data->get();
    }

    public function getAll()
    {
        return ExamEnrollmentGrades::with([
            'exam_enrollment'
        ])
        ->get();
    }

    public function create(array $request)
    {
        $exam = $this->examRepository->findById($request['exam_id']);
        $exam->final_grade = $request['final_grade'];
        $exam->grading_type = $request['grading_type'];
        $exam->save();

        foreach ($request['grade_ids'] as $key => $gradeId) {
            $data = [
                'exam_enrollments_id' => $request['exam_id'],
                'grade_settings_id'   => $gradeId,
                'min_value'           => $request['min_value'][$key],
                'max_value'           => $request['max_value'][$key],
            ];
            ExamEnrollmentGrades::create($data);
        }

        return $request['exam_id'];
    }

    public function findById($id)
    {
        return Subject::withTranslation()
            ->where('id', $id)
            ->whereHas('grades')
            ->with(['grades' => function ($query) {
                    $query->withTranslation();
                }])
            ->first();
    }

    public function update(int $id, array $request)
    {
        $this->delete($id);
        return $this->create($request);
    }

    public function delete(int $id)
    {
        $data = $this->findById($id);
        return $data->grades()->delete();
    }

}
