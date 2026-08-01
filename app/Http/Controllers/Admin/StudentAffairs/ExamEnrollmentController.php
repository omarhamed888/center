<?php

namespace App\Http\Controllers\Admin\StudentAffairs;

use App\Http\Controllers\Controller;
use App\Models\ExamEnrollment;
use App\Http\Requests\StudentAffairs\ExamEnrollmentRequest;
use App\RepositoryInterface\ExamEnrollmentInterface;
use App\Events\NewMessageNotification;
use Illuminate\Http\Request;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\App;
use Illuminate\Routing\Controllers\HasMiddleware;
use Illuminate\Routing\Controllers\Middleware;
use DataTables;
use Storage;
use App\Models\Group;
use App\Models\Student;
use App\Models\ExamGrades;
use App\Models\ExamEnrollmentGrades;
use Carbon\Carbon;
use Excel;
use App\Exports\StudentsGradesExport;
use App\Http\Requests\StudentAffairs\ExamGradesRequest;
use App\Imports\ExamGradesImport;
use Illuminate\Support\Facades\DB;
use Maatwebsite\Excel\Validators\ValidationException;
use App\Traits\ImageTrait;

class ExamEnrollmentController extends Controller implements HasMiddleware
{
    use ImageTrait;

    protected $examEnrollmentRepository, $groupsRepository, $subjectsRepository, $teachersRepository, $academicYearRepository;

    public static function middleware(): array
    {
        return [
            new Middleware('permission:View Exam Enrollment', only: ['index']),
            new Middleware('permission:Create Exam Enrollment', only: ['store']),
            new Middleware('permission:Edit Exam Enrollment', only: ['update', 'changeActive']),
            new Middleware('permission:Delete Exam Enrollment', only: ['destroy']),
        ];
    }

    public function __construct(ExamEnrollmentInterface $examEnrollmentRepository)
    {
        $this->examEnrollmentRepository = $examEnrollmentRepository;
        $this->subjectsRepository = App::make('SubjectCrudRepository');
        $this->teachersRepository = App::make('TeacherCrudRepository');
        $this->academicYearRepository = App::make('AcademicYearCrudRepository');
    }

    /**
     * Display a listing of the resource.
     */
    public function index(Request $request)
    {
        if ($request->ajax()) {
            $examEnrollment = $this->examEnrollmentRepository->getAll();
            return DataTables::of($examEnrollment)
                ->addColumn('subject', function ($row) {
                    return $row->subject?->name ?? __('N/A');
                })
                ->addColumn('teacher', function ($row) {
                    return $row->teacher?->name ?? __('N/A');
                })
                ->addColumn('actions', function ($row) {
                    return view('admin.pages.student-affairs.exam-enrollment.partials.actions', [
                        'id' => $row->id,
                        'image' => $row->getRawOriginal('image'),
                        'canEnterGrades' => $row->group !== null,
                    ]);
                })
                ->rawColumns(['actions'])
                ->make(true);
        }
        $exams = $this->examEnrollmentRepository->getAll();
        return view('admin.pages.student-affairs.exam-enrollment.index', compact('exams'));
    }

    /**
     * Show the form for creating a new resource.
     */
    public function create()
    {
        $groups = $this->examEnrollmentRepository->getGroupsWithStudents();
        $subjects = $this->subjectsRepository->getActiveRecords();
        
        $teachers = $this->teachersRepository->getActiveRecords();
        $academic_years = $this->academicYearRepository->getAll();
        return view('admin.pages.student-affairs.exam-enrollment.create',compact('groups', 'subjects', 'teachers', 'academic_years'));
    }

    /**
     * Store a newly created resource in storage.
     */
    public function store(ExamEnrollmentRequest $request)
    {
        try {
            $examEnrollment = $this->examEnrollmentRepository->create($request->validated());

            $examEnrollment->final_grade = $request->final_grade;
            $examEnrollment->grading_type = $request->grading_type;
            $examEnrollment->save();

            foreach ($request->grade_ids as $key => $gradeId) {
                ExamEnrollmentGrades::create([
                    'exam_enrollments_id' => $examEnrollment->id,
                    'grade_settings_id'   => $gradeId,
                    'min_value'           => $request->min_value[$key],
                    'max_value'           => $request->max_value[$key],
                ]);
            }

            $group = Group::findOrFail($request->group_id);
            $testDate = $request['test_date'];

            if (Carbon::parse($testDate)->isToday() || Carbon::parse($testDate)->isFuture()) {
                $students = $group->students;
                foreach ($students as $student) {
                    $message = __('exam_scheduled', [
                        'group' => $group->name,
                        'subject' => $group->groupTeacherSubjects()->firstWhere('subject_id', $request->subject_id)->subject->name,
                        'date' => Carbon::parse($testDate)->format('Y-m-d'),
                    ]);

                    event(new NewMessageNotification($message, $student->id));
                }
            }

            toastr()->success(__('Record successfully created.'));
        } catch (\Exception $e) {
            dd($e);
            toastr()->error(__('Something went wrong.'));
            return redirect()->back();
        }

        if ($request->save == 'new') {
            return redirect()->route(auth()->getDefaultDriver().'.exam-enrollment.create');
        } elseif ($request->save == 'close') {
            return redirect()->route(auth()->getDefaultDriver() . '.exam-enrollment.index');
        }
        return redirect()->route(auth()->getDefaultDriver().'.exam-enrollment.edit', $examEnrollment->id);
    }
    /**
     * Show the form for editing the specified resource.
     */
    public function edit($examEnrollmentId)
    {
        $examEnrollment = $this->examEnrollmentRepository->findById($examEnrollmentId);
        $groups = $this->examEnrollmentRepository->getGroupsWithStudents();

        return view('admin.pages.student-affairs.exam-enrollment.edit', compact('groups', 'examEnrollment'));
    }

    /**
     * Update the specified resource in storage.
     */
    public function update(ExamEnrollmentRequest $request, $examEnrollmentId)
    {
        try {
            $examEnrollment = $this->examEnrollmentRepository->findById($examEnrollmentId);
            $examEnrollment = $this->examEnrollmentRepository->update($examEnrollmentId, $request->validated());
            $group = Group::findOrFail($request->group_id);

            // $data = $request->validated();
            // $data['academic_year_id'] = $group->academic_year_id;
            // $data['teacher_id'] = $group->groupTeacherSubjects()->firstWhere('subject_id', $request->subject_id)->subject->teacher_id;

            // if ($request->hasFile('image')) {
            //     $data['image'] = $this->verifyAndUpload($data, 'image', 'exams');
            // }

            // $examEnrollment = $examEnrollment->update($data);//$this->examEnrollmentRepository->update($examEnrollmentId, $data);

            $examEnrollment->final_grade = $request->final_grade;
            $examEnrollment->grading_type = $request->grading_type;
            $examEnrollment->save();

            ExamEnrollmentGrades::where('exam_enrollments_id', $examEnrollment->id)->delete();
            foreach ($request->grade_ids as $key => $gradeId) {
                ExamEnrollmentGrades::create([
                    'exam_enrollments_id' => $examEnrollment->id,
                    'grade_settings_id'   => $gradeId,
                    'min_value'           => $request->min_value[$key],
                    'max_value'           => $request->max_value[$key],
                ]);
            }

            $oldDate = $examEnrollment->test_date;
            $newDate = $request['test_date'];
            $newDateIsFuture = Carbon::parse($newDate)->isToday() || Carbon::parse($newDate)->isFuture();
            $oldDateIsFuture = Carbon::parse($oldDate)->isToday() || Carbon::parse($oldDate)->isFuture();

            if ($newDateIsFuture) {
                if (!$oldDateIsFuture) {
                    $message = __('exam_scheduled', [
                        'group' => $group->name,
                        'subject' => $group->groupTeacherSubjects()->firstWhere('subject_id', $request->subject_id)->subject->name,
                        'date' => Carbon::parse($newDate)->format('Y-m-d'),
                    ]);
                } else {
                    $message = __('exam_modified', [
                        'group' => $group->name,
                        'subject' => $group->groupTeacherSubjects()->firstWhere('subject_id', $request->subject_id)->subject->name,
                        'new_date' => Carbon::parse($newDate)->format('Y-m-d'),
                    ]);
                }

                $students = $group->students;
                foreach ($students as $student) {
                    event(new NewMessageNotification($message, $student->id));
                }
            }

            toastr()->success(__('Record successfully updated.'));
        } catch (\Exception $e) {
            dd($e);
            toastr()->error(__('Something went wrong.'));
        }

        if ($request->save == 'new') {
            return redirect()->route(auth()->getDefaultDriver() . '.exam-enrollment.create');
        } elseif ($request->save == 'close') {
            return redirect()->route(auth()->getDefaultDriver() . '.exam-enrollment.index');
        }

        return redirect()->back();
    }

    /**
     * Remove the specified resource from storage.
     */
    public function destroy($id)
    {
        try {
            $this->examEnrollmentRepository->delete($id);
            toastr()->success(__('Record successfully deleted.'));
        } catch (\Exception $e) {
            // dd($e->getMessage());
            toastr()->error(__('Something went wrong.'));
        }
        return redirect()->back();
    }

    public function downloadExam($id)
    {
        $examEnrollment = $this->examEnrollmentRepository->findById($id);

        if ($examEnrollment->getRawOriginal('image')) {
            $relativePath = $examEnrollment->getRawOriginal('image');
            $filePath = Storage::disk('public')->path($relativePath);
            $fileName = basename($filePath);
            return response()->download($filePath, $fileName);
        }
        toastr()->error(__('Something went wrong.'));
        return redirect()->back();
    }

    public function GradesExcel(Request $request)
    {
        $action = $request->input('action');
        $testId = $request->input('test_id');

        if ($action === 'download') {
            return $this->downloadGradeExcel($testId);
        } elseif ($action === 'upload') {
            return $this->uploadExamGrades($request);
        }
    }

    public function downloadGradeExcel($examId)
    {
        $exam = ExamEnrollment::findOrFail($examId);
        $group = $exam->group;

        $students = Student::whereHas('student_group', function ($query) use ($group) {
            $query->where('group_id', $group->id);
        })
        ->select('code', 'name')
        ->orderBy('name', 'asc')
        ->get();

        return Excel::download(new StudentsGradesExport($students, $examId, $exam->name), 'students_Grades.xlsx');
    }

    public function uploadExamGrades(Request $request)
    {
        try {
            $request->validate([
                'excel_file' => 'required|mimes:xls,xlsx',
            ]);
            
            session()->forget('import_errors');
            $file = $request->file('excel_file');

            $import = new ExamGradesImport();
            Excel::import($import, $file);

            $errors = $import->getErrors();
            if (!empty($errors)) {
                session()->flash('import_errors', $errors);
            } else {
                toastr()->success(__('Grades uploaded successfully.'));
            }
        } catch (\Maatwebsite\Excel\Validators\ValidationException $e) {
            $failures = $e->failures();
            $errors = [];

            foreach ($failures as $failure) {
                $errors[] = [
                    'row' => $failure->row(),
                    'error' => $failure->errors()[0],
                ];
            }
            session()->flash('import_errors', $errors);
        } catch (\Exception $e) {
            toastr()->error(__('Something went wrong: ') . $e->getMessage());
        }

        return redirect()->back();
    }
}
