<?php

namespace App\Livewire\Admin;

use Livewire\Component;
use Livewire\Attributes\On;
use Illuminate\Contracts\View\View;
use App\RepositoryInterface\GroupSessionInterface;

class EditGroupSession extends Component
{
    public $modalData = null;
    protected $groupSessionRepository;

    public function __construct()
    {
        $this->groupSessionRepository = app(GroupSessionInterface::class);
    }

    public function resetModalData()
    {
        $this->reset(['modalData']);
    }

    #[On('openModal')]
    public function openModal($id)
    {
        $this->resetModalData();
        $this->modalData = $this->groupSessionRepository->findById($id);
        $this->dispatch('modalShow');
    }

    public function render(): View
    {
        return view('admin.livewire.edit-group-session');
    }
}
