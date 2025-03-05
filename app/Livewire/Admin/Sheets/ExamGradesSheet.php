<?php

namespace App\Livewire\Admin\Sheets;

use Livewire\Component;
use App\Models\Student;
use App\Models\Group;
use App\Models\AcademicYear;
use App\Models\ExamEnrollment;
use Carbon\Carbon;

class ExamGradesSheet extends Component
{
    public $academicYears = [];
    public $selectedAcademicYearId;
    public $selectedGroupId;
    public $filteredGroups = [];
    public $filteredStudents = [];
    public $studyClassName;
    public $groupName;
    public $examNames = [];
    public $groupExams = [];
    public $months = [];
    public $selectedMonth;

    public function mount()
    {
        $this->academicYears = AcademicYear::where('active', 1)
            ->withTranslation()
            ->whereHas('groups')
            ->get();
    }

    public function selectAcademicYear($id)
    {
        $this->selectedAcademicYearId = $id;

        $this->selectedGroupId = null;
        $this->filteredGroups = [];
        $this->filteredStudents = [];
        $this->studyClassName = null;
        $this->groupName = null;
        $this->examNames = [];
        $this->groupExams = [];
        $this->selectedMonth = null;

        $this->filteredGroups = Group::withTranslation()
            ->whereHas('student_group', function ($query) use ($id) {
                $query->where('academic_year_id', $id);
            })
            ->get();

        $this->calculateMonths($id);
        $this->dispatch('updateSelect2Options', $this->filteredGroups);
    }

    public function calculateMonths($academicYearId)
    {
        $academicYear = AcademicYear::find($academicYearId);
        if ($academicYear) {
            $startDate = Carbon::parse($academicYear->start_date);
            $endDate = Carbon::parse($academicYear->end_date);

            $this->months = [];
            while ($startDate->lte($endDate)) {
                $this->months[] = $startDate->format('m');
                $startDate->addMonth();
            }
        }
    }

    public function selectMonth($month)
    {
        $this->selectedMonth = $month;

        $this->filteredStudents = [];
        $this->selectedGroupId = null;
        $this->groupExams = [];

        foreach ($this->filteredGroups as $group) {
            $exams = ExamEnrollment::where('group_id', $group->id)
                ->where('academic_year_id', $this->selectedAcademicYearId)
                ->whereMonth('test_date', $month)
                ->pluck('name')
                ->unique()
                ->toArray();

            $this->groupExams[$group->id] = $exams;

            $students = Student::whereHas('student_group', function ($query) use ($group) {
                $query->where('group_id', $group->id);
                $query->where('academic_year_id', $this->selectedAcademicYearId);
            })
            ->orderBy('name', 'asc')
            ->get();

            $this->filteredStudents[$group->id] = $students;
        }
    }

    public function selectGroup($groupIds)
    {
        $this->selectedGroupId = $groupIds;
        $this->filteredStudents = [];
        $this->examNames = [];
        $this->selectedMonthName = null;

        if (empty($groupIds)) {
            $this->filteredGroups = Group::withTranslation()
                ->whereHas('student_group', function ($query) {
                    $query->where('academic_year_id', $this->selectedAcademicYearId);
                })
                ->get();
        } else {
            $this->filteredGroups = Group::withTranslation()
                ->whereHas('student_group', function ($query) {
                    $query->where('academic_year_id', $this->selectedAcademicYearId);
                })
                ->whereIn('id', $groupIds)
                ->get();
        }

        foreach ($this->filteredGroups as $group) {
            $students = Student::whereHas('student_group', function ($query) use ($group) {
                $query->where('group_id', $group->id);
                $query->where('academic_year_id', $this->selectedAcademicYearId);
            })
            ->orderBy('name', 'asc')
            ->get();

            if ($students->isNotEmpty()) {
                $this->filteredStudents[$group->id] = $students;
            }
        }
    }

    public function render()
    {
        $students = collect($this->filteredStudents)->map(function ($students, $groupId) {
            return collect($students)->map(function ($student) use ($groupId) {
                $group = $this->filteredGroups->firstWhere('id', $groupId);
                $studyClassName = $group->study_class->name;
                $groupName = $group->name;
                $monthName = $this->selectedMonth ? Carbon::createFromFormat('m', $this->selectedMonth)->format('F') : null;

                return [
                    'id' => $student->id,
                    'name' => $student->name,
                    'exams' => $this->groupExams[$groupId] ?? [],
                    'group' => $groupName,
                    'study_class' => $studyClassName,
                    'month' => $monthName,
                ];
            });
        })->flatten(1)->toArray();

        $this->dispatch('updatePrintData', $students);

        return view('admin.livewire.sheets.exam-grades-sheet');
    }
}