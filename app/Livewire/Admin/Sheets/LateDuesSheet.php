<?php

namespace App\Livewire\Admin\Sheets;

use Livewire\Component;
use App\Models\Student;
use App\Models\Group;
use App\Models\AcademicYear;
use App\Models\StudyClass;
use Carbon\Carbon;
use App\Repositories\DBStudentTransactionRepository;
use App\Models\StudentGroup;

class LateDuesSheet extends Component
{
    public $groups, $academicYears = [];
    public $from_date, $to_date;
    public $selectedAcademicYearId;
    public $selectedGroupId = [];
    public $filteredGroups = [];
    public $filteredStudents = [];
    public $months = [];
    public $studyClassName;
    public $groupName;
    public $studentsWithLateDues = [];

    protected $studentTransactionRepo;

    public function __construct()
    {
        $this->studentTransactionRepo = new DBStudentTransactionRepository();
    }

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

        $this->selectedGroupId = [];
        $this->filteredGroups = [];
        $this->filteredStudents = [];
        $this->groups = null;
        $this->from_date = null;
        $this->to_date = null;
        $this->months = [];
        $this->studyClassName = null;
        $this->groupName = null;
        $this->studentsWithLateDues = [];

        $this->filteredGroups = Group::withTranslation()
            ->whereHas('student_group', function ($query) use ($id) {
                $query->where('academic_year_id', $id);
            })
            ->get();

        $this->dispatch('updateSelect2Options', $this->filteredGroups);

        $academicYear = AcademicYear::find($id);
        if ($academicYear) {
            $startDate = Carbon::parse($academicYear->start_date);
            $endDate = Carbon::parse($academicYear->end_date);

            while ($startDate->lte($endDate)) {
                $this->months[] = $startDate->format('F');
                $startDate->addMonth();
            }
        }
    }

    public function selectGroup($groupIds)
    {
        $this->selectedGroupId = $groupIds;

        $this->filteredStudents = [];
        $this->studentsWithLateDues = [];

        if (empty($groupIds)) {
            $groupIds = $this->filteredGroups->pluck('id')->toArray();
        }

        foreach ($groupIds as $groupId) {
            if ($groupId === 'all') {
                $students = Student::whereHas('student_group', function ($query) {
                    $query->where('academic_year_id', $this->selectedAcademicYearId);
                })
                ->orderBy('name', 'asc')
                ->get();

                if ($students->isNotEmpty()) {
                    $this->filteredStudents['all'] = $students;
                }
                break;
            } else {
                $group = Group::find($groupId);

                $students = Student::whereHas('student_group', function ($query) use ($groupId) {
                    $query->where('group_id', $groupId);
                    $query->where('academic_year_id', $this->selectedAcademicYearId);
                })
                ->orderBy('name', 'asc')
                ->get();

                if ($students->isNotEmpty()) {
                    $this->filteredStudents[$groupId] = $students;
                }
            }
        }

        $this->calculateLateDues();
    }

    public function calculateLateDues()
    {
        $this->studentsWithLateDues = [];

        foreach ($this->filteredStudents as $groupId => $groupStudents) {
            $group = Group::find($groupId);
            $monthlyPayment = $group->payment_student;

            $academicYear = AcademicYear::find($this->selectedAcademicYearId);
            $academicYearStartDate = Carbon::parse($academicYear->start_date);
            $academicYearEndDate = Carbon::parse($academicYear->end_date);
            $currentDate = Carbon::now();

            foreach ($groupStudents as $student) {
                $studentGroup = StudentGroup::where([
                    'student_id' => $student->id,
                    'group_id' => $groupId,
                    'academic_year_id' => $this->selectedAcademicYearId,
                ])->first();

                $joinDate = Carbon::parse($studentGroup->created_at);

                if ($joinDate->lt($academicYearStartDate)) {
                    $joinDate = $academicYearStartDate;
                }

                $allMonths = [];
                $startDate = $joinDate->copy();
                $endDate = $currentDate->lt($academicYearEndDate) ? $currentDate : $academicYearEndDate;

                while ($startDate->lte($endDate)) {
                    $allMonths[] = $startDate->format('F');
                    $startDate->addMonth();
                }

                $studentTransactions = $this->studentTransactionRepo->getStudentPayments(
                    $groupId,
                    $student->id,
                    $this->selectedAcademicYearId,
                    false
                );

                $existingMonths = $studentTransactions->pluck('payment_date')->map(function ($date) {
                    return Carbon::parse($date)->format('F');
                })->toArray();

                $missingMonths = array_diff($allMonths, $existingMonths);

                $lateDueMonths = [];
                $totalLateDue = 0;

                foreach ($missingMonths as $month) {
                    $lateDueMonths[$month] = $monthlyPayment;
                    $totalLateDue += $monthlyPayment;
                }

                if (!empty($lateDueMonths)) {
                    $this->studentsWithLateDues[$groupId][] = [
                        'name' => $student->name,
                        'late_due_months' => $lateDueMonths,
                        'total_late_due' => $totalLateDue,
                    ];
                }
            }
        }
    }

    public function render()
    {
        $printData = [];
        foreach ($this->studentsWithLateDues as $groupId => $lateDues) {
            $group = $this->filteredGroups->firstWhere('id', $groupId);
            $studyClassName = $group->study_class->name;
            $groupName = $group->name;

            foreach ($lateDues as $student) {
                $printData[] = [
                    'student' => [
                        'name' => $student['name'],
                    ],
                    'group' => $groupName,
                    'study_class' => $studyClassName,
                    'late_due_months' => $student['late_due_months'],
                    'total_late_due' => $student['total_late_due'],
                ];
            }
        }

        $this->dispatch('updatePrintData', $printData);
        
        return view('admin.livewire.sheets.late-due-sheet');
    }
}