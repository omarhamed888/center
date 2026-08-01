<?php

namespace App\Http\Controllers\Admin\StudentAffairs;

use App\Http\Controllers\Controller;
use App\Models\ExamGrades;
use App\Models\ExamEnrollment;
use App\Http\Requests\StudentAffairs\ExamGradesRequest;
use App\RepositoryInterface\ExamEnrollmentInterface;
use Illuminate\Http\Request;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\App;
use Illuminate\Routing\Controllers\HasMiddleware;
use Illuminate\Routing\Controllers\Middleware;
use App\Events\NewMessageNotification;
use DataTables;

class ExamGradesController extends Controller implements HasMiddleware
{
    protected $examGradeRepository, $examEnrollmentRepository, $subjectsRepository , $groupsRepository, $teachersRepository, $academicYearRepository;

    public static function middleware(): array
    {
        return [
            new Middleware('permission:View Exam Grades', only: ['index']),
            new Middleware('permission:Create Exam Grades', only: ['store']),
            new Middleware('permission:Edit Exam Grades', only: ['update', 'changeActive']),
            new Middleware('permission:Delete Exam Grades', only: ['destroy']),
        ];
    }

    public function __construct(ExamEnrollmentInterface $examEnrollmentRepository)
    {
        $this->groupsRepository = App::make('GroupsCrudRepository');
        $this->examGradeRepository = App::make('examGradesCrudRepository');
        $this->examEnrollmentRepository = $examEnrollmentRepository;
        $this->subjectsRepository = App::make('SubjectCrudRepository');
    }

    /**
     * Display a listing of the resource.
     */
    public function index(Request $request)
    {
        if ($request->ajax()) {
            $examGrade = $this->examGradeRepository->getAll();

            return DataTables::of($examGrade)
                ->addColumn('actions', function ($row) {
                    return view('admin.pages.student-affairs.exam-grade.partials.actions', ['id' => $row->id]);
                })
                ->rawColumns(['actions'])
                ->make(true);
        }
        return view('admin.pages.student-affairs.exam-grade.index');
    }

    /**
     * Show the form for creating a new resource.
     */
    public function create()
    {
        $exam_enrollments = $this->examEnrollmentRepository->getAll();
        $exam = null;
        return view('admin.pages.student-affairs.exam-grade.create',compact('exam_enrollments', 'exam'));
    }

    /**
     * Store a newly created resource in storage.
     */
    public function store(ExamGradesRequest $request)
    {
        try {
            $examGrades = $this->examGradeRepository->create($request->validated());

            foreach ($examGrades as $examGrade) {
                $studentId = $examGrade->student->id;
                $examName = $examGrade->exam_enrollment->name;
                $grade = $examGrade->grade;

                $message = __('exam_grade_added', [
                    'grade' => $grade,
                    'exam_name' => $examName,
                ]);

                broadcast(new NewMessageNotification($message, $studentId))->toOthers();
            }

            toastr()->success(__('Record successfully created.'));
        } catch (\Exception $e) {
            dd($e->getMessage());
            toastr()->error(__('Something went wrong.'));
            return redirect()->back();
        }

        if ($request->save == 'new') {
            return redirect()->route(auth()->getDefaultDriver().'.exam-grade.create');
        } elseif ($request->save == 'close') {
            return redirect()->route(auth()->getDefaultDriver().'.exam-grade.index');
        }

        return redirect()->route(auth()->getDefaultDriver().'.exam-grade.edit', $request->test_id);
    }
    /**
     * Show the form for editing the specified resource.
     */
    public function edit($id)
    {
        $exam = ExamEnrollment::findOrFail($id);
        $studentGrade = $this->examGradeRepository->findByTestId($id);
        return view('admin.pages.student-affairs.exam-grade.edit', compact('exam', 'studentGrade'));
    }

    /**
     * Update the specified resource in storage.
     */
    public function update(ExamGradesRequest $request, $examGradeId)
    {
        try {
            $examGrade = $this->examGradeRepository->findById($examGradeId);
            $examGradeUpdate = $this->examGradeRepository->update($examGradeId, $request->validated());

            $students = $request->input('student_ids');
            $grades = $request->input('grades');
            $attend = $request->input('attend');

            foreach ($students as $index => $studentId) {
                $newGrade = $grades[$index];
                $oldExamGrade = $this->examGradeRepository->findByStudentIdAndTestId($studentId, $examGrade->test_id);

                if ($oldExamGrade) {
                    $examGradeUpdate = $this->examGradeRepository->updateGrade([
                        'student_id' => $studentId,
                        'grade' => $newGrade,
                        'test_id' => $examGrade->test_id,
                        'academic_year_id' => $examGrade->academic_year_id,
                        'attend' => $attend[$studentId] ?? 0,
                    ]);

                    $examName = $examGrade->exam_enrollment->name;
                    $oldGrade = $oldExamGrade->grade;

                    $message = __('exam_grade_updated', [
                        'exam_name' => $examName,
                        'old_grade' => $oldGrade,
                        'new_grade' => $newGrade,
                    ]);
                    broadcast(new NewMessageNotification($message, $studentId))->toOthers();
                }
            }

            toastr()->success(__('Record successfully updated.'));
        } catch (\Exception $e) {
            dd($e);
            toastr()->error(__('Something went wrong.'));
            return redirect()->back();
        }

        if ($request->save == 'new') {
            return redirect()->route(auth()->getDefaultDriver() . '.exam-grade.create');
        } elseif ($request->save == 'close') {
            return redirect()->route(auth()->getDefaultDriver() . '.exam-grade.index');
        }

        return redirect()->back();
    }

    public function destroy($id)
    {
        try {
            $return = $this->examGradeRepository->delete('test_id', $id);
            toastr()->success(__('Record successfully deleted.'));
        } catch (\Exception $e) {
            // dd($e->getMessage());
            toastr()->error(__('Something went wrong.'));
        }
        return redirect()->back();
    }

    public function checkGrade($id)
    {
        $exam = ExamEnrollment::with('group')->findOrFail($id);

        if (!$exam->group) {
            toastr()->error(__('Cannot enter grades because the exam group no longer exists.'));

            return redirect()->route(auth()->getDefaultDriver() . '.exam-enrollment.index');
        }

        $studentGrade = $this->examGradeRepository->findByTestId($id);

        if ($studentGrade) {
            return view('admin.pages.student-affairs.exam-grade.edit', compact('exam', 'studentGrade'));
        } else {
            return view('admin.pages.student-affairs.exam-grade.create', compact('exam'));
        }
    }
}
