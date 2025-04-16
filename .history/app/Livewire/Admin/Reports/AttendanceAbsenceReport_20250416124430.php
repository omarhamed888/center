<?php

namespace App\Livewire\Admin\Reports;

use Livewire\Component;
use App\Models\Student;
use App\Models\StudentAttendance;
use App\Models\Group;
use App\Models\GroupSession;
use App\Models\AcademicYear;

class AttendanceAbsenceReport extends Component
{
    public $groups, $academicYears = [];
    public $from_date, $to_date;
    public $selectedAcademicYearId;
    public $selectedGroupId;
    public $selectedSessionId;
    public $filteredGroups = [];
    public $filteredStudents = [];
    public $student_id = [];
    public $attendanceRecords = [];
    public $groupSessions = [];
    public $perPage = 20;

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
        $this->student_id = null;
        $this->filteredGroups = [];
        $this->filteredStudents = [];
        $this->attendanceRecords = [];
        $this->groups = null;
        $this->from_date = null;
        $this->to_date = null;
        $this->groupSessions = [];

        $this->filteredGroups = Group::withTranslation()
            ->with(['group_sessions'])
            ->whereHas('group_sessions', function ($q) use ($id) {
                $q->where('academic_year_id', $id);
            })
            ->whereHas('student_group')->get();
        $this->dispatch('updateSelect2Options', $this->filteredStudents);
    }


    public function selectGroup($id)
    {
        $this->reset(['attendanceRecords', 'groupSessions', 'filteredStudents']);
        gc_collect_cycles();

        $this->selectedGroupId = $id;

        $this->groupSessions = GroupSession::where([
                'group_id' => $id,
                'academic_year_id' => $this->selectedAcademicYearId
            ])->get();

        $this->filteredStudents = Student::whereHas('student_group', function ($query) use ($id) {
            $query->where('group_id', $id);
            $query->where('academic_year_id', $this->selectedAcademicYearId);
        })->get();

        $this->dispatch('updateSelect2Options', $this->filteredStudents);

        $this->fetchAttendance();
    }

    public function selectSession($id)
    {
        $this->selectedSessionId = $id;
        $this->fetchAttendance();
    }

    public function fetchAttendance()
    {
        if ($this->from_date && $this->to_date && $this->to_date < $this->from_date) {
            toastr()->error(__('The "To Date" must be a day after the "From Date".'));
            return $this->attendanceRecords = [];
        }

        if ($this->selectedGroupId) {
            $this->attendanceRecords = [];
            
            $query = StudentAttendance::with([
                    'session' => function($q) {
                        $q->select('id', 'group_id', 'academic_year_id', 'session_date', 'teacher_id', 'subject_id');
                    },
                    'session.teacher' => function($q) {
                        $q->select('id', 'name');
                    },
                    'session.subject' => function($q) {
                        $q->select('id', 'name');
                    },
                    'student' => function($q) {
                        $q->select('id', 'name');
                    }
                ])
                ->whereHas('session', function ($subQuery) {
                    $subQuery->where('group_id', $this->selectedGroupId);
                    $subQuery->where('academic_year_id', $this->selectedAcademicYearId);
                });

            if ($this->student_id && !in_array('all', $this->student_id)) {
                $query->whereIn('student_id', $this->student_id);
            }

            if ($this->selectedSessionId) {
                $query->whereHas('session', function ($subQuery) {
                    $subQuery->where('id', $this->selectedSessionId);
                });
            }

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

            $this->attendanceRecords = $query->get()
                ->sortBy(function ($record) {
                    return $record->student->name;
                })
                ->values();
        } else {
            $this->attendanceRecords = [];
        }

        $this->attendanceRecords = $query->paginate($this->perPage);
    }

    public function updatedFromDate()
    {
        $this->fetchAttendance();
    }

    public function updatedToDate()
    {
        $this->fetchAttendance();
    }

    protected $listeners = [
        'refresh' => '$refresh',
    ];
    
    public function hydrate()
    {
        // Clear memory before hydration
        $this->attendanceRecords = [];
        gc_collect_cycles();
    }

    public function render()
    {
        $this->dispatch('updatePrintData', $this->attendanceRecords);
        return view('admin.livewire.reports.attendance-absence-report');
    }
}
