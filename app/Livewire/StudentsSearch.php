<?php

namespace App\Livewire;

use Livewire\Component;
use Livewire\WithPagination;
use App\Models\Student;
use App\Models\Group;
use App\Repositories\DBStudentGroupsRepository;
use Illuminate\Support\Facades\App;
use Illuminate\Support\Facades\Session;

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

    public function __construct()
    {
        $this->studentGroupsRepository = App::make(DBStudentGroupsRepository::class);
    }

    public function mount($groupId = null)
    {
        $this->dataGroups = $this->studentGroupsRepository->getGroups($groupId)->get();

        if ($groupId) {
            $this->isUpdated = true;
            $this->groupId = $groupId;
            $this->loadGroupStudents();

            $group = Group::find($this->groupId);
            $this->groupName = $group ?? $group->name;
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

    public function addStudent($id)
    {
        $student = Student::find($id);
        if ($student && !array_key_exists($id, $this->selectedStudents)) {
            $this->selectedStudents[$id] = [
                'id' => $id,
                'name' => $student->name,
                'code' => $student->code,
            ];
        }
    }

    public function removeStudent($id)
    {
        if (array_key_exists($id, $this->selectedStudents)) {
            unset($this->selectedStudents[$id]);
        }
    }

    public function saveStudents()
    {
        try {
            if ($this->isUpdated) {
                \DB::table('student_groups')->where('group_id', $this->groupId)->delete();
            }

            foreach ($this->selectedStudents as $student) {
                \DB::table('student_groups')->insert([
                    'group_id' => $this->groupId,
                    'student_id' => $student['id'],
                ]);
            }

            $this->selectedStudents = [];
            toastr()->success(__('Record successfully saved.'));
            return redirect()->route(auth()->getDefaultDriver().'.student-groups.index');
        } catch (\Exception $e) {
            toastr()->error(__('Something went wrong.'));
        }
    }

    public function render()
    {
        $excludedStudentIds = array_keys($this->selectedStudents);

        $students = $this->studentGroupsRepository->getStudents($excludedStudentIds, $this->search)
            ->paginate($this->perPage);

        return view('livewire.students-search', [
            'students' => $students,
            'selectedStudents' => $this->selectedStudents,
            'groups' => $this->dataGroups,
            'groupName' => $this->groupName ?? '',
        ]);
    }
}
