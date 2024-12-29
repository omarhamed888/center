<?php

namespace App\Livewire\Admin\Reports;

use Livewire\Component;
use App\Models\Student;
use App\Models\DailyFollowUp;

class DailyFollowUpReport extends Component
{
    public $search = '';
    public $studentSelected = false;
    public $selectedStudent = null;
    public $studyClasses, $groups, $dailyFollowUps = [];
    public $from_date, $to_date;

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

            $this->fetchDailyFollowUps();
        } else {
            $this->studyClasses = null;
            $this->groups = null;
            $this->dailyFollowUps = [];
        }

        $this->search = $student->name ?? '';
        $this->studentSelected = true;
    }

    public function fetchDailyFollowUps()
    {
        if ($this->selectedStudent) {
            $query = DailyFollowUp::with([
                'homeworkStatus.translations',
                'studentBehavior.translations',
                'groupSession',
            ])
            ->where('student_id', $this->selectedStudent->id);

            if ($this->from_date) {
                $query->whereHas('groupSession', function ($subQuery) {
                    $subQuery->whereDate('session_date', '>=', $this->from_date);
                });
            }

            if ($this->to_date) {
                $query->whereHas('groupSession', function ($subQuery) {
                    $subQuery->whereDate('session_date', '<=', $this->to_date);
                });
            }

            $this->dailyFollowUps = $query->get();
        }
    }
    
    public function updatedSearch()
    {
        $this->selectedStudent = null;
        $this->studentSelected = false;
        $this->dailyFollowUps = [];
        $this->from_date = null;
        $this->to_date = null;
    }

    public function updatedFromDate()
    {
        $this->fetchDailyFollowUps();
    }

    public function updatedToDate()
    {
        $this->fetchDailyFollowUps();
    }

    public function render()
    {
        $students = $this->getStudents($this->search)->get();

        return view('admin.livewire.reports.daily-follow-up-report', compact('students'));
    }
}
