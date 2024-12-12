<?php

namespace App\Livewire;

use Livewire\Component;
use Livewire\WithPagination;
use App\Models\Student;
use App\Models\Group;
use Illuminate\Support\Facades\Session;

class EditStudentsGroups extends Component
{
    use WithPagination;
    protected $paginationTheme = 'bootstrap';

    public $groupId;
    public $groups;
    public $groupStudents = [];
    public $allStudents = [];
    public $search = '';
    public $selectedStudents = [];

    public function mount($groupId = null)
    {
        $locale = app()->getLocale();

        $this->groups = Group::join('group_translations', 'groups.id', '=', 'group_translations.group_id')
            ->where('group_translations.locale', $locale)
            ->select('groups.id', 'group_translations.name as name')
            ->get();

        // If a group is selected, load its students
        if ($groupId) {
            $this->groupId = $groupId;
            $this->loadGroupStudents();
        }
    }

    public function updatedGroupId()
    {
        $this->loadGroupStudents();
    }

    private function loadGroupStudents()
    {
        if ($this->groupId) {
            // Fetch students belonging to the selected group
            $this->groupStudents = Student::join('student_groups', 'students.id', '=', 'student_groups.student_id')
                ->where('student_groups.group_id', $this->groupId)
                ->select('students.id', 'students.name', 'students.code')
                ->get()
                ->toArray();

            // Update selected students
            $this->selectedStudents = array_column($this->groupStudents, null, 'id');
        }
    }

    public function addStudent($id)
    {
        $student = Student::find($id);
        if ($student && !isset($this->selectedStudents[$id])) {
            $this->selectedStudents[$id] = [
                'id' => $id,
                'name' => $student->name,
                'code' => $student->code,
            ];
        }
    }

    public function removeStudent($id)
    {
        if (isset($this->selectedStudents[$id])) {
            unset($this->selectedStudents[$id]);
        }
    }

    public function saveGroupStudents()
    {
        try {
            $this->validate([
                'groupId' => 'required|exists:groups,id',
                'selectedStudents' => 'array',
                'selectedStudents.*.id' => 'exists:students,id',
            ]);

            // Sync students with the group
            \DB::table('student_groups')
                ->where('group_id', $this->groupId)
                ->delete();

            foreach ($this->selectedStudents as $student) {
                \DB::table('student_groups')->insert([
                    'group_id' => $this->groupId,
                    'student_id' => $student['id'],
                ]);
            }

            toastr()->success(__('Students successfully updated.'));
        } catch (\Exception $e) {
            toastr()->error(__('Something went wrong.'));
        }
    }

    public function render()
    {
        $excludedStudentIds = array_keys($this->selectedStudents);

        // Fetch students not already selected
        $this->allStudents = Student::query()
            ->when($this->search, function ($query) {
                $query->where(function ($subQuery) {
                    $subQuery->where('name', 'like', '%' . $this->search . '%')
                        ->orWhere('code', 'like', '%' . $this->search . '%');
                });
            })
            ->when($excludedStudentIds, function ($query) use ($excludedStudentIds) {
                $query->whereNotIn('id', $excludedStudentIds);
            })
            ->get();

        return view('livewire.edit-students-groups', [
            'allStudents' => $this->allStudents,
        ]);
    }
}
