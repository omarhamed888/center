<?php

namespace App\Livewire\Admin;

use Livewire\Component;
use Livewire\WithPagination;
use App\Models\Student;
use App\Models\Group;
use App\RepositoryInterface\StudentGroupInterface;
use Illuminate\Support\Facades\App;
/*use Illuminate\Support\Facades\Session;*/
use App\Rules\UniqueStudentSchedule;

class StudentsSearch extends Component
{
    use WithPagination;
    protected $paginationTheme = 'bootstrap';

    public $search = '';
    public $perPage = 5;
    public $studentsGroup = null;
    public $selectedStudents = [];
    public $groupId;
    public $dataGroups;
    public $isUpdated = false;
    protected $studentGroupsRepository;
    protected $groupsRepository;
    protected $groupDetails;
    //public $selectedGroupDetails = [];

    public function __construct()
    {
        $this->studentGroupsRepository = app(StudentGroupInterface::class);
        $this->groupsRepository = App::make('GroupsCrudRepository');
    }

    public function mount($groupId = null)
    {
        $this->dataGroups = $this->studentGroupsRepository->getGroups($groupId)->get();

        if ($groupId) {
            $this->isUpdated = true;
            $this->groupId = $groupId;
            $this->loadGroupStudents();
            //$this->loadGroupDetails();
        }
    }

    public function loadGroupStudents()
    {
        $studentsGroup = $this->studentGroupsRepository->getGroupStudents($this->groupId);
	    foreach ( $studentsGroup as $student) {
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
        $rule = new UniqueStudentSchedule($id, $this->groupId);

        if (!$rule->passes('groupId', $this->groupId)) {
            return $this->alertMessage( $rule->message(), 'error');
        }

        $student = Student::find($id);
        $group = Group::find($this->groupId);
    
        if ($student && !array_key_exists($id, $this->selectedStudents) && $group && $group->student_number > 0) {
            $this->selectedStudents[$id] = [
                'id' => $id,
                'name' => $student->name,
                'code' => $student->code,
            ];

            //$group->decrement('student_number');
            //$this->loadGroupDetails();
        } elseif ($group && $group->student_number <= 0) {
            toastr()->error(__('No more students can be added to this group. Maximum student limit reached.'));
        }
    }
    
    public function removeStudent($id)
    {
        if (array_key_exists($id, $this->selectedStudents)) {
            unset($this->selectedStudents[$id]);

            //$group = Group::find($this->groupId);
            //if ($group) {
                //$group->increment('student_number');
                //$this->loadGroupDetails(); 
            //}
        }
    }

    public function loadGroupDetails()
    {
        if ($this->groupId) {
            $this->groupDetails = $this->groupsRepository->findById($this->groupId);
            /*Group::with(['teacher', 'subject', 'classroom.translations', 'study_class.translations'])->find($this->groupId);
            if ($group) {
                $this->selectedGroupDetails = [
                    'name' => $group->name,
                    'teacher' => $group->teacher->name,
                    'subject' => $group->subject->name,
                    'student_number' => $group->student_number,
                    'session_number' => $group->session_number,
                    'classroom' => $group->classroom->translations->where('locale', config()->get('translatable.locales'))->first()->name ?? $group->classroom->name,
                    'study_class' => $group->study_class->translations->where('locale', config()->get('translatable.locales'))->first()->name ?? $group->study_class->name,
                ];
            }*/
        } /*else {
            $this->selectedGroupDetails = [];
        }*/
    }

    public function render()
    {
        $this->loadGroupDetails();
        $excludedStudentIds = array_keys($this->selectedStudents);
        $students = $this->studentGroupsRepository->getStudents($excludedStudentIds, $this->search)->paginate($this->perPage);
        return view('admin.livewire.students-search', [
            'students' => $students,
            'selectedStudents' => $this->selectedStudents,
            'groups' => $this->dataGroups,
            'groupDetails' => $this->groupDetails,
        ]);
    }
}
