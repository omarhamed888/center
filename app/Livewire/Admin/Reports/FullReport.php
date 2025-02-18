<?php

namespace App\Livewire\Admin\Reports;

use Livewire\Component;
use App\Models\Student;
use App\Models\ExamGrades;
use App\Models\Group;
use App\Models\GroupSession;
use App\Models\AcademicYear;
use Mpdf\Mpdf;

class FullReport extends Component
{
    public $groups, $academicYears = [];
    public $from_date, $to_date;
    public $selectedAcademicYearId;
    public $selectedGroupId;
    public $selectedSessionId;
    public $filteredGroups = [];
    public $filteredStudents = [];
    public $student_id;
    public $fullRecords = [];
    public $followUpRecords = [];
    public $gradesRecords = [];
    public $studentName;

    public function mount()
    {
        $this->academicYears = AcademicYear::where('active', 1)->withTranslation()->get();
    }

    public function selectAcademicYear($id)
    {
        $this->selectedAcademicYearId = $id;

        $this->selectedGroupId = null;
        $this->student_id = null;
        $this->filteredGroups = [];
        $this->filteredStudents = [];
        $this->fullRecords = [];
        $this->gradesRecords = [];
        $this->groups = null;
        $this->from_date = null;
        $this->to_date = null;

        $this->filteredGroups = Group::withTranslation()
            ->with(['group_sessions'])
            ->whereHas('group_sessions', function ($q) use ($id) {
                $q->where('academic_year_id', $id);
            })->where('academic_year_id', $id)->get();
        $this->dispatch('updateSelect2Options', $this->filteredStudents);
    }


    public function selectGroup($id)
    {
        $this->selectedGroupId = $id;

        $this->filteredStudents = Student::whereHas('student_group', function ($query) use ($id) {
            $query->where('group_id', $id);
            $query->where('academic_year_id', $this->selectedAcademicYearId);
        })->get()->map(function ($student) {
            return [
                'id' => $student->id,
                'name' => $student->name,
                'code' => $student->code,
            ];
        });

        $this->dispatch('updateSelect2Options', $this->filteredStudents);

        //$this->fetchFullRecords();
        //$this->fetchGrades();
    }

    public function fetchFullRecords()
    {
        if ($this->selectedGroupId && $this->student_id) {
            $student = Student::find($this->student_id);
            $this->studentName = $student->name;
            $this->studentId = $student->id;

            $group = Group::with(['study_class'])
                ->find($this->selectedGroupId);

            $query = GroupSession::with([
                    'students' => function ($q) {
                        $q->where('student_id', $this->student_id);
                    },
                    'student_attendance' => function ($q) {
                        $q->where('student_id', $this->student_id);
                    },
                    'daily_follow_up' => function ($q) {
                        $q->where('student_id', $this->student_id);
                    },
                    'teacher',
                    'subject'
                ])
                ->where('academic_year_id', $this->selectedAcademicYearId)
                ->where('group_id', $this->selectedGroupId);

            $sessions = $query->get();

            $filteredSessions = $sessions->map(function ($session) {
                return [
                    'session_date' => $session->session_date,
                    'teacher' => $session->teacher,
                    'subject' => $session->subject,
                    'student' => $session->students->first(),
                    'attendance' => $session->student_attendance->first(),
                    'daily_follow_up' => $session->daily_follow_up->first(),
                ];
            });

            $this->fullRecords = [
                'sessions' => $filteredSessions,
                'studentName' => $this->studentName,
                'studentId' => $this->studentId,
                'group' => $group,
            ];
        } else {
            $this->fullRecords = [];
        }
    }

    public function fetchGrades()
    {
        if ($this->selectedGroupId && $this->student_id) {
            $query = ExamGrades::with([
                    'exam_enrollment', 
                    'exam_enrollment.group', 
                    'exam_enrollment.subject.grades.translations',
                    'exam_enrollment.grades.grade_settings'
                ])
                ->whereHas('exam_enrollment', function ($query) {
                    $query->where('group_id', $this->selectedGroupId);
                    $query->where('academic_year_id', $this->selectedAcademicYearId);
                })
                ->where('academic_year_id', $this->selectedAcademicYearId);

            if ($this->student_id) {
                $query->where('student_id', $this->student_id);
            }

            $this->gradesRecords = $query->get()->map(function ($examGrade) {
                $subject = $examGrade->exam_enrollment->subject;
                $teacher = $examGrade->exam_enrollment->teacher;
                $grading = $subject->calcGrade($examGrade->grade);

                $gradeName = null;
                $gradeColor = null;

                if ($examGrade->exam_enrollment->grades) {
                    foreach ($examGrade->exam_enrollment->grades as $grade) {
                        if ($examGrade->grade >= $grade->min_value && $examGrade->grade <= $grade->max_value) {
                            $gradeName = $grade->grade_settings->translations->first()?->name;
                            $gradeColor = $grade->grade_settings->color;
                            break;
                        }
                    }
                }

                return (object)[
                    'exam_grade' => $examGrade,
                    'grade_value' => $examGrade->grade,
                    'final_grade' => $examGrade->exam_enrollment->subject->final_grade,
                    'grade_color' => $gradeColor ?? $grading['color'] ?? null,
                    'grade_name' => $gradeName ?? $grading['name'] ?? null,
                    'subject_name' => $subject->name,
                    'teacher_name' => $teacher->name,
                    'student' => $examGrade->student,
                    'exam_date' => $examGrade->exam_enrollment->test_date ?? null,
                ];
            });
        } else {
            $this->gradesRecords = [];
        }
    }
    
    public function generatePdf()
    {
        $html = view('admin.pages.reports.print.full-report', [
            'data' => [
                'fullRecords' => $this->fullRecords,
                'gradesRecords' => $this->gradesRecords,
            ],
            'title' => __('Full Student Report'),
            'username' => auth()->user()->name,
        ])->render();
        $mpdf = new Mpdf([
            'mode' => 'utf-8',
            'format' => 'A4',
            'default_font' => 'dejavusans'
        ]);
        $mpdf->WriteHTML($html);
        $pdfContent = $mpdf->Output('', 'S');
        $pdfBase64 = base64_encode($pdfContent);
        $fileName = __('Full Student Report').'.pdf';
        $this->dispatch('showPdf', ['pdfData' => $pdfBase64, 'fileName' => $fileName]);
    }

    public function render()
    {
        return view('admin.livewire.reports.full-report');
    }
}
