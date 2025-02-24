<?php

namespace App\Livewire\Admin\Sheets;

use Livewire\Component;
use App\Models\Student;
use App\Models\Group;
use App\Models\GroupSession;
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
    public $selectedGroupId;
    public $filteredGroups = [];
    public $filteredStudents = [];
    public $groupSessions = [];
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

        $this->selectedGroupId = null;
        $this->filteredGroups = [];
        $this->filteredStudents = [];
        $this->groups = null;
        $this->from_date = null;
        $this->to_date = null;
        $this->groupSessions = [];
        $this->months = [];
        $this->studyClassName = null;
        $this->groupName = null;
        $this->studentsWithLateDues = [];

        $this->filteredGroups = Group::withTranslation()
            ->with(['group_sessions'])
            ->whereHas('group_sessions', function ($q) use ($id) {
                $q->where('academic_year_id', $id);
            })
            ->whereHas('student_group')->get();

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

    public function selectGroup($id)
    {
        $this->selectedGroupId = $id;

        $group = Group::find($id);
        if ($group) {
            $this->groupName = $group->name;
            $this->studyClassName = $group->study_class->name;
        }

        $this->groupSessions = GroupSession::where([
                'group_id' => $id,
                'academic_year_id' => $this->selectedAcademicYearId
            ])->get();

        $this->filteredStudents = collect(Student::whereHas('student_group', function ($query) use ($id) {
            $query->where('group_id', $id);
            $query->where('academic_year_id', $this->selectedAcademicYearId);
        })
        ->orderBy('name', 'asc')
        ->get(['id', 'name', 'phone', 'notes']));

        $this->calculateLateDues();
    }

    public function calculateLateDues()
    {
        $this->studentsWithLateDues = [];

        $group = Group::find($this->selectedGroupId);
        $monthlyPayment = $group->payment_student;

        $academicYear = AcademicYear::find($this->selectedAcademicYearId);
        $academicYearStartDate = Carbon::parse($academicYear->start_date);
        $academicYearEndDate = Carbon::parse($academicYear->end_date);
        $currentDate = Carbon::now();

        foreach ($this->filteredStudents as $student) {
            $studentGroup = StudentGroup::where([
                'student_id' => $student->id,
                'group_id' => $this->selectedGroupId,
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
                $this->selectedGroupId,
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
                $this->studentsWithLateDues[] = [
                    'name' => $student->name,
                    'late_due_months' => $lateDueMonths,
                    'total_late_due' => $totalLateDue,
                ];
            }
        }
    }

    public function render()
    {
        $students = collect($this->filteredStudents)->map(function ($student) {
            return [
                'id' => $student->id,
                'name' => $student->name,
                'group' => $this->groupName,
                'study_class' => $this->studyClassName,
                'studentsWithLateDues' => $this->studentsWithLateDues,
            ];
        });

        $this->dispatch('updatePrintData', $students->toArray());

        return view('admin.livewire.sheets.late-due-sheet');
    }
}