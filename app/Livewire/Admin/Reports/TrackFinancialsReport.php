<?php

namespace App\Livewire\Admin\Reports;

use Illuminate\Contracts\View\View;
use Illuminate\Support\Facades\App;
use Livewire\WithPagination;
use App\Models\CustomAudit;
use Livewire\Attributes\On;
use Livewire\Component;
use Carbon\Carbon;

class TrackFinancialsReport extends Component
{
    use WithPagination;
    protected $paginationTheme = 'bootstrap';
    protected $records = [];

    public 
        $start_date = null,
        $end_date = null,
        $auditable_type = 'all',
        $event = 'all',
        $order_by = 'ASC',
        $perPage = 10,
        $types = [
            'App\Models\StudentTransactionDetail' => 'Student Transactions',
            'App\Models\TeacherTransactionDetail' => 'Teacher Transactions',
            'App\Models\Finance' => 'Finances'
        ];

    #[On('setDate')]
    public function setDate($date, $attribute)
    {
        $this->$attribute = $date;
        $this->getRecords();
    }

    public function getRecords()
    {
        if (!empty($this->start_date) && !empty($this->end_date)) {
            $start_date = Carbon::parse($this->start_date);
            $end_date = Carbon::parse($this->end_date);
            if ($end_date->lt($start_date)) {
                $this->alertMessage( __('The "To Date" must be a day after the "From Date".'), 'error');
                $this->records = [];
                $this->start_date = $this->end_date = null;
            } else {
                $query = CustomAudit::whereBetween('created_at', [$this->start_date. ' 00:00:00', $this->end_date. ' 23:59:59']);

                if ($this->auditable_type && $this->auditable_type != 'all') 
                    $query->where('auditable_type', $this->auditable_type);

                if ($this->event && $this->event != 'all') 
                    $query->where('event', $this->event);

                $this->records = $query->orderBy('id', $this->order_by)->paginate();
            }
        }
    }

    public function alertMessage($message, $type)
    {
        $this->dispatch(
            'alert',
            ['type' => $type,  'message' => $message]
        );
    }

    public function render(): View
    {
        $audits = [];
        if (!empty($this->records))
            $audits = $this->records->items();
        
        $this->dispatch('updatePrintData', $this->records);
        return view('admin.livewire.reports.track-financials-report', [
            'audits' => $audits, 'paginator' => $this->records
        ]);
    }
}
