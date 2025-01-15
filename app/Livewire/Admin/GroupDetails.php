<?php

namespace App\Livewire\Admin;

use Livewire\Component;
use Livewire\Attributes\On;
use Illuminate\Contracts\View\View;
use Illuminate\Support\Facades\App;

class GroupDetails extends Component
{
    protected $groupRepository;
    public $group = null;

    public function __construct()
    {
        $this->groupRepository = App::make('GroupsCrudRepository');
    }

    public function mount($group_id = null)
    {
        if ($group_id) {
            $this->getGroupData($group_id);
        }
    }

    #[On('getGroupData')]
    public function getGroupData($group_id)
    {
        $this->resetComponentData();
        if ($group_id && auth()->getDefaultDriver() == 'admin') {
            $this->group = $this->groupRepository->findById($group_id);
            $this->dispatch('groupData', $this->group);
        }
    }

    public function resetComponentData()
    {
        $this->reset(['group']);
    }

    public function render(): View
    {
        return view('admin.livewire.group-details');
    }
}
