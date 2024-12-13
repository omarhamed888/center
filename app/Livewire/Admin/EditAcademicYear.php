<?php

namespace App\Livewire\Admin;

use Livewire\Component;
use Livewire\Attributes\On;
use Illuminate\Contracts\View\View;
use Illuminate\Support\Facades\App;

class EditAcademicYear extends Component
{
    public $languageCode = null;
    public $modalData = null;
    public $name = '';
    public $start_date = '';
    public $end_date = '';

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
        $dataRepository = App::make('AcademicYearCrudRepository');
        $this->modalData = $dataRepository->findById($languageId);
        if(empty($this->languageCode))
            $this->languageCode = app()->getLocale();
        $this->name = $this->modalData->translateOrNew($this->languageCode)->name;
        $this->start_date = $this->modalData->start_date;
        $this->end_date = $this->modalData->end_date;
        $this->dispatch('modalShow');
    }

    #[On('getByLanguage')]
    public function getByLanguage($languageCode)
    {
        $this->languageCode = $languageCode;
        $this->name = $this->modalData->translateOrNew($this->languageCode)->name;
        $this->start_date = $this->modalData->start_date;
        $this->end_date = $this->modalData->end_date;
    }

    public function render()
    {
        return view('admin.livewire.edit-academic-year');
    }
}
