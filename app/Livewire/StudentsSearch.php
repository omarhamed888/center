<?php

namespace App\Livewire;

use Livewire\Component;
use Livewire\WithPagination;
use App\Models\Student;
use App\Models\Group;
use Illuminate\Support\Facades\Session;

class StudentsSearch extends Component
{
    use WithPagination;
    protected $paginationTheme = 'bootstrap';

    public $search = '';
    public $perPage = 10;
    public $selectedStudents = [];
    public $groupId;
    public $groups;

    public function mount($groupId = null)
    {
        $locale = app()->getLocale();
        $this->groups = Group::join('group_translations', 'groups.id', '=', 'group_translations.group_id')
            ->leftJoin('student_groups', 'groups.id', '=', 'student_groups.group_id')
            ->where('group_translations.locale', $locale)
            ->whereNull('student_groups.group_id')
            ->select('groups.id', 'group_translations.name as name')
            ->get();
        $this->groupId = $groupId ?? null;
        $this->selectedStudents = Session::get('selected_students', []);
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
            Session::put('selected_students', $this->selectedStudents);
        }
    }

    public function removeStudent($id)
    {
        if (array_key_exists($id, $this->selectedStudents)) {
            unset($this->selectedStudents[$id]);
            Session::put('selected_students', $this->selectedStudents);
        }
    }

    public function saveStudents()
    {
        try {
            $this->validate([
                'selectedStudents' => 'required|array',
                'selectedStudents.*.id' => 'required|exists:students,id',
                'groupId' => 'required|exists:groups,id',
            ]);

            foreach ($this->selectedStudents as $student) {
                $existingStudentGroup = \DB::table('student_groups')
                    ->where('group_id', $this->groupId)
                    ->where('student_id', $student['id'])
                    ->exists();

                if (!$existingStudentGroup) {
                    \DB::table('student_groups')->insert([
                        'group_id' => $this->groupId,
                        'student_id' => $student['id'],
                    ]);
                }
            }
            $this->selectedStudents = [];
            Session::forget('selected_students');

            toastr()->success(__('Record successfully created.'));

            return redirect()->route(auth()->getDefaultDriver().'.student-groups.index');
        } catch (\Exception $e) {
            \Log::error('Error saving students to group', [
                'group_id' => $this->groupId,
                'selected_students' => $this->selectedStudents,
                'error' => $e->getMessage(),
            ]);
            toastr()->error(__('Something went wrong.'));
        }
    }

    public function render()
    {
        $excludedStudentIds = array_map(fn($student) => (int) $student['id'], $this->selectedStudents);

        $students = Student::query()
            ->when($this->search, function ($query) {
                $query->where(function ($subQuery) {
                    $subQuery->where('name', 'like', '%' . $this->search . '%')
                            ->orWhere('code', 'like', '%' . $this->search . '%');
                });
            })
            ->when(!empty($excludedStudentIds), function ($query) use ($excludedStudentIds) {
                $query->whereNotIn('id', $excludedStudentIds);
            })
            ->paginate($this->perPage);

        return view('livewire.students-search', [
            'students' => $students,
            'selectedStudents' => $this->selectedStudents,
            'groups' => $this->groups,
        ]);
    }
}
