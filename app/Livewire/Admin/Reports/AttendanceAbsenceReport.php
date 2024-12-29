<?php

namespace App\Livewire\Admin\Reports;

use Livewire\Component;
use App\Models\Student;
use App\Models\StudentAttendance;
use App\Models\Group;
use App\Models\AcademicYear;

class AttendanceAbsenceReport extends Component
{
    public $search = '';
    public $studentSelected = false;
    public $selectedStudent = null;
    public $studyClasses, $groups, $academicYears = [];
    public $from_date, $to_date;
    public $attendances = [];
    public $selectedGroup = null;
    public $selectedAcademicYear = null;


    public function getStudents($search = '')
    {
        return Student::where('active', 1)
            ->where(function ($subQuery) use ($search) {
                $subQuery->where('name', 'like', '%' . $search . '%')
                    ->orWhere('code', 'like', '%' . $search . '%');
            });
    }

    public function selectStudent($id)
    {
        $student = Student::with(['student_group.group.study_class'])->find($id);

        if ($student) {
            $this->selectedStudent = $student;

            $this->studyClasses = $student->student_group
                ->pluck('group.study_class.name')
                ->unique()
                ->join(', ');

            $this->groups = $student->student_group
                ->pluck('group.name')
                ->unique()
                ->join(', ');

            $this->academicYears = $student->student_group
                ->pluck('group.academic_year.name')
                ->unique()
                ->join(', ');

            $this->fetchAttendance();
        } else {
            $this->studyClasses = null;
            $this->groups = null;
            $this->attendances = [];
        }

        $this->search = $student->name ?? '';
        $this->studentSelected = true;
    }

    public function selectGroup($groupName)
    {
        $group = Group::withTranslation()
            ->whereTranslation('name', $groupName)
            ->first();

        if ($group) {
            $this->selectedGroup = $group->id;
        } else {
            $this->selectedGroup = null;
        }

        $this->fetchAttendance();
    }

    public function selectAcademicYear($academicYear)
    {
        $academicYear = AcademicYear::withTranslation()
            ->whereTranslation('name', $academicYear)
            ->first();

        if ($academicYear) {
            $this->selectedAcademicYear = $academicYear->id;
        } else {
            $this->selectedAcademicYear = null;
        }

        $this->fetchAttendance();
    }

    public function fetchAttendance()
    {
        if ($this->selectedStudent) {
            $query = StudentAttendance::with('session')
                ->where('student_id', $this->selectedStudent->id);

            if ($this->from_date) {
                $query->whereHas('session', function ($subQuery) {
                    $subQuery->whereDate('session_date', '>=', $this->from_date);
                });
            }

            if ($this->to_date) {
                $query->whereHas('session', function ($subQuery) {
                    $subQuery->whereDate('session_date', '<=', $this->to_date);
                });
            }

            if ($this->selectedGroup) {
                $query->whereHas('session.group', function ($subQuery) {
                    $subQuery->where('id', $this->selectedGroup);
                });
            }

            if ($this->selectedAcademicYear) {
                $query->whereHas('session.academic_year', function ($subQuery) {
                    $subQuery->where('id', $this->selectedAcademicYear);
                });
            }

            $this->attendances = $query->get();
        }
    }

    public function updatedFromDate()
    {
        $this->fetchAttendance();
    }

    public function updatedToDate()
    {
        $this->fetchAttendance();
    }


    public function updatedSearch()
    {
        $this->selectedStudent = null;
        $this->studentSelected = false;
        $this->attendances = [];
        $this->from_date = null;
        $this->to_date = null;
    }

    public function render()
    {
        $students = $this->getStudents($this->search)->get();

        return view('admin.livewire.reports.attendance-absence-report', compact('students'));
    }
}
