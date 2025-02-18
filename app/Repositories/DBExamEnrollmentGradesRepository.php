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
            ->whereDoesntHave('exame_enrollment_grades');

        if ($exam_id) {
            $data->orWhere('id', $exam_id);
        }

        return $data->get();
    }

    public function getAll()
    {
        return ExamEnrollment::whereHas('exame_enrollment_grades')
            ->with(['exame_enrollment_grades'])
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
        $exam = $this->examRepository->findById($id);
        $exam->final_grade = $request['final_grade'];
        $exam->grading_type = $request['grading_type'];
        $exam->save();

        ExamEnrollmentGrades::where('exam_enrollments_id', $exam->id)->delete();
        foreach ($request['grade_ids'] as $key => $gradeId) {
            $data = [
                'exam_enrollments_id' => $exam->id,
                'grade_settings_id'   => $gradeId,
                'min_value'           => $request['min_value'][$key],
                'max_value'           => $request['max_value'][$key],
            ];

            ExamEnrollmentGrades::create($data);
        }

        return $exam->id;
    }

    public function delete(int $id)
    {
        $exam = $this->examRepository->findById($id);
        ExamEnrollmentGrades::where('exam_enrollments_id', $exam->id)->delete();
        
        $exam->final_grade = 0;
        $exam->grading_type = 'absolute';
        $exam->save();
        
        return true;
    }
}
