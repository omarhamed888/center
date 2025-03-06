<?php

namespace App\Repositories;
use App\RepositoryInterface\ExamGradesInterface;
use App\Models\ExamEnrollment;
use App\Models\ExamGrades;

class DBExamGradesRepository implements ExamGradesInterface
{
    public function getAll()
    {
        return ExamEnrollment::whereHas('student_grade', function ($query) {
            $query->whereColumn('exam_enrollments.id', 'exam_grades.test_id');
        })
        ->withCount('student_grade')
        ->get();
    }

    public function create(array $request)
    {
        $grades = $request['grades'];
        $studentIds = $request['student_ids'];
        $testId = $request['test_id'];
        $attend = $request['attend'];

        $examGrades = [];

        foreach ($studentIds as $index => $studentId) {
            $attendanceStatus = isset($attend[$studentId]) ? 1 : 0;

            $examGrades[] = [
                'test_id' => $testId,
                'student_id' => $studentId,
                'grade' => $grades[$index] ?? null,
                'academic_year_id' => $request['academic_year_id'],
                'attend' => $attendanceStatus,
            ];
        }

        ExamGrades::insert($examGrades);

        return ExamGrades::where('test_id', $testId)->get();
    }

    public function findById($examGradeId)
    {
        $examGrade = ExamGrades::find($examGradeId);

        return $examGrade;
    }

    public function update(int $id, array $data)
    {
        $testId = $data['test_id'];
        $grades = $data['grades'];
        $academicYearId = $data['academic_year_id'];

        return ExamGrades::find($id);
    }

    public function delete($id, $value)
    {
        return ExamGrades::where($id, $value)->delete();
    }

    public function getExams($examId = null)
    {
        $query = ExamEnrollment::with('student_grade')
            ->whereDoesntHave('student_grade');

        if ($examId) {
            $query->orWhere('id', $examId);
        }

        return $query;
    }

    public function getGradesForExam($examId)
    {
        return ExamGrades::where('test_id', $examId)->pluck('grade', 'student_id')->toArray();
    }

    public function findByTestId($testId)
    {
        return ExamGrades::where('test_id', $testId)->first();
    }

    public function updateGrade(array $data)
    {
        $grade = ExamGrades::where('test_id', $data['test_id'])
            ->where('student_id', $data['student_id'])
            ->first();

        if ($grade) {
            return $grade->update([
                'grade' => $data['grade'],
                'attend' => $data['attend'],
            ]);
        }
        return false;
    }

    public function findByStudentIdAndTestId($studentId, $testId)
    {
        return ExamGrades::where('student_id', $studentId)
            ->where('test_id', $testId)
            ->first();
    }
}
