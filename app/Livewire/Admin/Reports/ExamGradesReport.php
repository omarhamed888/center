<?php

namespace App\Livewire\Admin\Reports;

use Livewire\Component;
use App\Models\Student;
use App\Models\ExamGrades;
use App\Models\Group;
use App\Models\StudyClass;
use App\Models\AcademicYear;
use App\Models\TotalGradeRating;
use Barryvdh\DomPDF\Facade\Pdf;
use Carbon\Carbon;

class ExamGradesReport extends Component
{
    public $academicYears = [];
    public $studyClasses = [];
    public $groups = [];
    public $billingMonths = [];
    
    public $selectedAcademicYearId;
    public $selectedStudyClassId;
    public $selectedGroupId;
    public $selectedMonth;
    
    public $studentsWithGrades = [];
    public $exists = false;

    public function mount()
    {
        $this->academicYears = AcademicYear::where('active', 1)
            ->withTranslation()
            ->whereHas('groups')
            ->get();
            
        $this->studyClasses = StudyClass::where('active', 1)
            ->withTranslation()
            ->get();
    }

    public function selectAcademicYear($id)
    {
        $this->selectedAcademicYearId = $id;
        $this->selectedStudyClassId = null;
        $this->selectedGroupId = null;
        $this->selectedMonth = null;
        $this->studentsWithGrades = [];
        
        $academicYear = AcademicYear::find($id);
        $this->generateBillingMonths($academicYear);
        
        $this->studyClasses = StudyClass::where('active', 1)
            ->withTranslation()
            ->whereHas('groups', function($q) use ($id) {
                $q->where('academic_year_id', $id);
            })
            ->get();
    }
    
    protected function generateBillingMonths($academicYear)
    {
        $this->billingMonths = [];
        
        if (!$academicYear) return;

        $start = Carbon::parse($academicYear->start_date)->startOfMonth();
        $end = Carbon::parse($academicYear->end_date)->endOfMonth();

        while ($start <= $end) {
            $monthKey = $start->format('Y-m');
            $monthNumber = $start->format('m');
            $monthName = YEAR_MONTHS[(int)$monthNumber - 1] ?? $start->format('F');
            
            $this->billingMonths[$monthKey] = $monthName;
            $start->addMonth();
        }
    }

    public function selectStudyClass($id)
    {
        $this->selectedStudyClassId = $id;
        $this->selectedGroupId = null;
        $this->studentsWithGrades = [];
        
        if ($this->selectedAcademicYearId) {
            $this->groups = Group::where('study_class_id', $id)
                ->where('academic_year_id', $this->selectedAcademicYearId)
                ->get();
        }
        
        $this->fetchGrades();
    }
    
    public function selectGroup($id)
    {
        $this->selectedGroupId = $id;
        $this->fetchGrades();
    }
    
    public function selectMonth($month)
    {
        $this->selectedMonth = $month;
        $this->fetchGrades();
    }

    public function fetchGrades()
    {
        $this->studentsWithGrades = [];
        $this->exists = false;

        if ($this->selectedAcademicYearId && $this->selectedStudyClassId && $this->selectedMonth) {
            $query = Student::with(['student_group.group' => function($query) {
                $query->where('academic_year_id', $this->selectedAcademicYearId)
                    ->where('study_class_id', $this->selectedStudyClassId);
            }])->whereHas('student_group', function ($query) {
                $query->where('academic_year_id', $this->selectedAcademicYearId)
                    ->whereHas('group', function($q) {
                        $q->where('study_class_id', $this->selectedStudyClassId);
                        if ($this->selectedGroupId) {
                            $q->where('id', $this->selectedGroupId);
                        }
                    });
            });

            $students = $query->get();
            $hasExams = false;

            $totalGradeRatings = TotalGradeRating::with('grade_settings')->get();

            foreach ($students as $student) {
                $grades = ExamGrades::where('student_id', $student->id)
                    ->whereHas('exam_enrollment', function ($query) {
                        $query->where('academic_year_id', $this->selectedAcademicYearId)
                            ->whereYear('test_date', Carbon::parse($this->selectedMonth)->year)
                            ->whereMonth('test_date', Carbon::parse($this->selectedMonth)->month)
                            ->whereHas('group', function($q) {
                                $q->where('study_class_id', $this->selectedStudyClassId);
                                if ($this->selectedGroupId) {
                                    $q->where('id', $this->selectedGroupId);
                                }
                            });
                    })
                    ->get();

                if ($grades->isNotEmpty()) {
                    $hasExams = true;
                }

                $totalGrade = $grades->sum('grade');

                $gradeName = '-';
                $gradeColor = '#ffffff';

                foreach ($totalGradeRatings as $rating) {
                    if ($totalGrade >= $rating->min_value && $totalGrade <= $rating->max_value) {
                        $gradeName = $rating->grade_settings->name;
                        $gradeColor = $rating->grade_settings->color;
                        break;
                    }
                }

                $groupName = $student->student_group->first()?->group?->name ?? '-';

                $this->studentsWithGrades[] = [
                    'student' => $student,
                    'group_name' => $groupName,
                    'total_grade' => $totalGrade,
                    'grade_name' => $gradeName,
                    'grade_color' => $gradeColor,
                ];
            }

            usort($this->studentsWithGrades, function ($a, $b) {
                return $b['total_grade'] <=> $a['total_grade'];
            });

            if (!$hasExams) {
                $this->exists = true;
                $this->studentsWithGrades = [];
            }
        }
    }

    public function render()
    {
        $this->dispatch('updatePrintData', $this->studentsWithGrades);
        return view('admin.livewire.reports.exam-grades-report');
    }
}