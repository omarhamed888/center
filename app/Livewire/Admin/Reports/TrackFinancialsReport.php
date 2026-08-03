<?php

namespace App\Livewire\Admin\Reports;

use App\NestApi\NestReportsAdminBridge;
use Carbon\Carbon;
use Illuminate\Contracts\View\View;
use Illuminate\Pagination\LengthAwarePaginator;
use Livewire\Attributes\On;
use Livewire\Component;
use Livewire\WithPagination;
use App\Models\CustomAudit;

class TrackFinancialsReport extends Component
{
    use WithPagination;
    use NestReportsAdminBridge;

    protected $paginationTheme = 'bootstrap';
    protected $records = [];

    public
        $start_date = null,
        $end_date = null,
        $auditable_type = 'all',
        $event = 'all',
        $order_by = 'ASC',
        $perPage = 15,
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
            } elseif ($this->nestReportsEnabled()) {
                $this->records = $this->loadNestRecords();
            } else {
                $query = CustomAudit::whereBetween('created_at', [$this->start_date. ' 00:00:00', $this->end_date. ' 23:59:59']);

                if ($this->auditable_type && $this->auditable_type != 'all')
                    $query->where('auditable_type', $this->auditable_type);

                if ($this->event && $this->event != 'all')
                    $query->where('event', $this->event);

                $this->records = $query->orderBy('id', $this->order_by)->paginate($this->perPage);
            }
        }
    }

    protected function loadNestRecords(): LengthAwarePaginator
    {
        $payload = $this->nestTrackFinancialsReport(request(), [
            'start_date' => $this->start_date,
            'end_date' => $this->end_date,
            'auditable_type' => $this->auditable_type,
            'event' => $this->event,
            'order_by' => $this->order_by,
            'page' => $this->getPage(),
            'per_page' => $this->perPage,
        ]);

        if (isset($payload['types']) && is_array($payload['types'])) {
            $this->types = $payload['types'];
        }

        $rows = collect($payload['data'] ?? [])->map(function (mixed $row) {
            if (! is_array($row)) {
                return (object) [];
            }

            return (object) [
                'id' => (string) ($row['id'] ?? ''),
                'event' => (string) ($row['event'] ?? ''),
                'auditable_type' => (string) ($row['auditable_type'] ?? ''),
                'admin_name' => (string) ($row['admin_name'] ?? ''),
                'custom_name' => (string) ($row['custom_name'] ?? ''),
                'old_values' => is_array($row['old_values'] ?? null) ? $row['old_values'] : [],
                'new_values' => is_array($row['new_values'] ?? null) ? $row['new_values'] : [],
                'old_status' => (string) ($row['old_status'] ?? ''),
                'new_status' => (string) ($row['new_status'] ?? ''),
                'replacable_fields' => is_array($row['replacable_fields'] ?? null) ? $row['replacable_fields'] : [],
                'created_at' => $row['created_at'] ?? null,
            ];
        });

        $meta = is_array($payload['meta'] ?? null) ? $payload['meta'] : [];
        $total = (int) ($meta['total'] ?? $rows->count());
        $perPage = (int) ($meta['per_page'] ?? $this->perPage);
        $page = (int) ($meta['page'] ?? $this->getPage());

        return new LengthAwarePaginator($rows, $total, max(1, $perPage), max(1, $page), [
            'path' => request()->url(),
            'pageName' => 'page',
        ]);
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

        $this->dispatch('updatePrintData', $audits);
        return view('admin.livewire.reports.track-financials-report', [
            'audits' => $audits, 'paginator' => $this->records
        ]);
    }
}
