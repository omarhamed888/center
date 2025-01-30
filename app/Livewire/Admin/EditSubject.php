<?php

namespace App\Livewire\Admin;

use Livewire\Component;
use Livewire\Attributes\On;
use Illuminate\Contracts\View\View;
use Illuminate\Support\Facades\App;

class EditSubject extends Component
{
    public $departments;
    public $teachers;
    public $languageCode = null;
    public $modalData = null;
    public $name = '';
    public $department_id = '';
    public $teacher_id = '';
    public $payment_teacher = 0.00;

    public function resetModalData()
    {
        $this->reset(['modalData', 'languageCode']);
    }

    #[On('openModal')]
    public function openModal($id)
    {
        $this->resetModalData();
        $this->dispatch('resetLanguageData');
        $this->dispatch('languageSelected', $id);
    }

    #[On('languageSelected')]
    public function loadModalData($languageId)
    {
        $dataRepository = App::make('SubjectCrudRepository');
        $departmentRepository = App::make('DepartmentCrudRepository');
        $teacherRepository = App::make('TeacherCrudRepository');
        $this->departments = $departmentRepository->getActiveRecords();
        $this->teachers = $teacherRepository->getActiveRecords(); 
        $this->modalData = $dataRepository->findById($languageId);
        if(empty($this->languageCode))
            $this->languageCode = app()->getLocale();
        $this->name = $this->modalData->translateOrNew($this->languageCode)->name;
        $this->department_id = $this->modalData->department_id;
        $this->teacher_id = $this->modalData->teacher_id;
        $this->payment_teacher = $this->modalData->payment_teacher;
        $this->dispatch('modalShow');
    }

    #[On('getByLanguage')]
    public function getByLanguage($languageCode)
    {
        $this->languageCode = $languageCode;
        $this->name = $this->modalData->translateOrNew($this->languageCode)->name;
    }

    public function render(): View
    {
        return view('admin.livewire.edit-subject', ['departments' => $this->departments, 'teachers' => $this->teachers]);
    }
}
