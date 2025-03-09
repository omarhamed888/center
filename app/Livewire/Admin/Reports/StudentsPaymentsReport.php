<?php

namespace App\Livewire\Admin\Reports;

use Illuminate\Contracts\View\View;
use Illuminate\Support\Facades\App;
use App\Models\StudentTransactionDetail;
use Livewire\Attributes\On;
use Livewire\Component;
use Carbon\Carbon;

class StudentsPaymentsReport extends Component
{
    protected $paymentStatusRepository;
    public 
        $statuses = [],
        $payment_status_id = 'all',
        $start_date = null,
        $end_date = null,
        $name = null,
        $records;

    public function __construct()
    {
        $this->paymentStatusRepository = App::make('PaymentStatusCrudRepository');
    }

    public function mount()
    {
        $this->statuses = $this->paymentStatusRepository->getActiveRecords()->whereNotIn('id', [5]);
    }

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
                $this->alertMessage(__('The "To Date" must be a day after the "From Date".'), 'error');
                $this->records = [];
                $this->start_date = $this->end_date = null;
            } else {
                $query = StudentTransactionDetail::with(['student', 'payment_status', 'transaction'])
                    ->whereBetween('payment_date', [$this->start_date . ' 00:00:00', $this->end_date . ' 23:59:59']);

                if ($this->payment_status_id && $this->payment_status_id != 'all') {
                    $query->where('payment_status_id', $this->payment_status_id);
                }

                if ($this->name) {
                    $query->whereHas('student', function ($q) {
                        $q->where('name', 'like', '%' . $this->name . '%')
                            ->orWhere('code', 'like', '%' . $this->name . '%');
                    });
                }

                $this->records = $query->get()
                    ->map(function ($record) {
                        if ($record->transaction) {
                            $monthNumber = substr($record->transaction->billing_month, 5, 2);
                            $monthName = YEAR_MONTHS[(int)$monthNumber - 1];
                        }
                        $record->billing_month_name = $monthName ?? null;
                        return $record;
                    })
                    ->sortBy(function ($record) {
                        return $record->student->name;
                    });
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
        $this->dispatch('updatePrintData', $this->records);
        return view('admin.livewire.reports.students-payments-report');
    }
}