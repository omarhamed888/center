<?php

namespace App\Livewire\Admin;

use Livewire\Component;
use Livewire\WithPagination;
use App\Models\Student;
use App\Models\Group;
use App\RepositoryInterface\StudentGroupInterface;
use App\RepositoryInterface\StudentRepositoryInterface;
use Illuminate\Support\Facades\App;
use App\Rules\UniqueStudentSchedule;

class StudentGroup extends Component
{
    use WithPagination;
    protected $paginationTheme = 'bootstrap';

    public $search = '';
    public $perPage = 5;
    public $studentsGroup = null;
    public $academicYearId = null;
    public $selectedStudents = [];
    public $remain;
    public $groupId;
    public $dataGroups;
    public $groupDetails = null;
    public $isUpdated = false;

    protected $studentGroupsRepository;
    protected $groupsRepository;
    protected $studentRepository;

    public function __construct()
    {
        $this->studentGroupsRepository = app(StudentGroupInterface::class);
        $this->studentRepository = App::make('StudentCrudRepository');
        $this->groupsRepository = App::make('GroupsCrudRepository');
    }

    public function mount($groupId = null)
    {
        $this->dataGroups = $this->studentGroupsRepository->getGroups($groupId)->get();

        if ($groupId) {
            $this->isUpdated = true;
            $this->groupId = $groupId;
            $this->academicYearId = $this->dataGroups->first()->academic_year_id;
            $this->loadGroupDetails();
            $this->loadGroupStudents();
        }
    }

    public function resetData()
    {
        $this->reset(['groupDetails', 'selectedStudents']);
    }

    public function loadGroupStudents()
    {
        $studentsGroup = $this->studentGroupsRepository->getGroupStudents($this->groupId, $this->academicYearId);
	    foreach ($studentsGroup as $student) {
            $this->selectedStudents[$student->id] = [
                'id' => $student->id,
                'name' => $student->name,
                'code' => $student->code,
            ];
        }
    }

    public function alertMessage($message, $type)
    {
        $this->dispatch(
            'alert',
            ['type' => $type,  'message' => $message]
        );
    }

    public function addStudent($id)
    {
        if ($this->groupId) {
            $rule = new UniqueStudentSchedule($id, $this->groupId);
            if (!$rule->passes('groupId', $this->groupId)) {
                return $this->alertMessage( $rule->message(), 'error');
            }

            $student = $this->studentRepository->findById($id);
            if ($this->groupDetails->student_number > 0 && $this->remain > 0) {
                $this->selectedStudents[$id] = [
                    'id' => $id,
                    'name' => $student->name,
                    'code' => $student->code,
                ];
            } elseif ($this->remain <= 0) {
                $this->alertMessage( __('No more students can be added to this group. Maximum student limit reached.'), 'error');
            }
        } else {
            $this->alertMessage( __('Choose group first.'), 'error');
        }
    }

    public function updateRemain()
    {
        if($this->groupDetails)
            $this->remain = $this->groupDetails->student_number - count($this->selectedStudents);
    }
    
    public function removeStudent($id)
    {
        if (array_key_exists($id, $this->selectedStudents)) 
            unset($this->selectedStudents[$id]);
    }

    public function loadGroupDetails()
    {
        $this->resetData();
        if ($this->groupId) 
            $this->groupDetails = $this->groupsRepository->findById($this->groupId);
        if ($this->isUpdated)
            $this->loadGroupStudents();
    }

    public function render()
    {
        $this->updateRemain();
        $excludedStudentIds = array_keys($this->selectedStudents);
        $students = $this->studentGroupsRepository->getStudents($excludedStudentIds, $this->search)->paginate($this->perPage);
        return view('admin.livewire.student-group', [
            'students' => $students
        ]);
    }
}
