<?php

namespace App\Livewire\Admin\Reports;

use Illuminate\Contracts\View\View;
use Illuminate\Support\Facades\App;
use App\Models\TeacherTransactionDetail;
use Livewire\Attributes\On;
use Livewire\Component;
use Livewire\WithPagination;
use Carbon\Carbon;
use Mpdf\Mpdf;

class TeachersPaymentsReport extends Component
{
    use WithPagination;

    protected $paymentStatusRepository;
    public 
        $statuses = [],
        $payment_status_id = 'all',
        $start_date = null,
        $end_date = null,
        $name = null,
        $perPage = 10;

    protected $paginationTheme = 'bootstrap';

    public function __construct()
    {
        $this->paymentStatusRepository = App::make('PaymentStatusCrudRepository');
    }

    public function mount()
    {
        $this->statuses = $this->paymentStatusRepository->getActiveRecords()->whereNotIn('id', [1, 3]);
    }

    #[On('setDate')]
    public function setDate($date, $attribute)
    {
        $this->$attribute = $date;
        $this->resetPage();
    }

    public function getTeacherPaymentsProperty()
    {
        $query = TeacherTransactionDetail::with(['transaction', 'teacher', 'payment_status', 'group', 'subject']);

        if ($this->start_date && $this->end_date) {
            $start_date = Carbon::parse($this->start_date)->startOfDay();
            $end_date = Carbon::parse($this->end_date)->endOfDay();
            
            if ($end_date->lt($start_date)) {
                $this->alertMessage(__('The "To Date" must be a day after the "From Date".'), 'error');
                $this->end_date = null;
                return collect();
            }
            
            $query->whereBetween('payment_date', [$start_date, $end_date]);
        }

        if ($this->payment_status_id && $this->payment_status_id != 'all') {
            $query->where('payment_status_id', $this->payment_status_id);
        }

        if ($this->name) {
            $query->whereHas('teacher', function ($q) {
                $q->where('name', 'like', '%' . $this->name . '%')
                    ->orWhere('code', 'like', '%' . $this->name . '%');
            });
        }

        return $query->paginate($this->perPage);
    }

    public function alertMessage($message, $type)
    {
        $this->dispatch(
            'alert',
            ['type' => $type,  'message' => $message]
        );
    }

    public function generatePdf()
    {
        $query = TeacherTransactionDetail::with(['transaction', 'teacher', 'payment_status', 'group', 'subject']);

        if ($this->start_date && $this->end_date) {
            $start_date = Carbon::parse($this->start_date)->startOfDay();
            $end_date = Carbon::parse($this->end_date)->endOfDay();
            
            if ($end_date->lt($start_date)) {
                $this->alertMessage(__('The "To Date" must be a day after the "From Date".'), 'error');
                return;
            }
            
            $query->whereBetween('payment_date', [$start_date, $end_date]);
        }

        if ($this->payment_status_id && $this->payment_status_id != 'all') {
            $query->where('payment_status_id', $this->payment_status_id);
        }

        if ($this->name) {
            $query->whereHas('teacher', function ($q) {
                $q->where('name', 'like', '%' . $this->name . '%')
                    ->orWhere('code', 'like', '%' . $this->name . '%');
            });
        }

        $payments = $query->get();
        
        $groupedPayments = $payments->groupBy('teacher_id')->map(function($teacherPayments) {
            $teacher = $teacherPayments->first()->teacher;
            
            return [
                'teacher' => [
                    'id' => $teacher->id,
                    'name' => $teacher->name,
                    'code' => $teacher->code,
                ],
                'payments' => $teacherPayments->map(function($payment) {
                    return [
                        'payment_date' => $payment->payment_date,
                        'transaction' => [
                            'billing_month' => $payment->transaction->billing_month ?? null,
                        ],
                        'payment_type' => $payment->payment_type,
                        'group' => $payment->group ? ['name' => $payment->group->name] : null,
                        'subject' => $payment->subject ? ['name' => $payment->subject->name] : null,
                        'payment_status' => [
                            'name' => $payment->payment_status->name,
                            'color' => $payment->payment_status->color,
                        ],
                        'amount' => $payment->amount,
                        'discounted' => $payment->discounted,
                        'bonus' => $payment->bonus,
                        'paid' => $payment->paid,
                        'total' => $payment->total,
                    ];
                })->sortBy('payment_date')->values()
            ];
        })->sortBy('teacher.name')->values();

        $mpdf = new Mpdf([
            'mode' => 'utf-8',
            'format' => 'A4',
            'default_font' => 'dejavusans',
            'tempDir' => storage_path('tmp'),
        ]);

        foreach ($groupedPayments as $index => $teacherData) {
            if ($index > 0) {
                $mpdf->AddPage();
            }

            $html = view('admin.pages.reports.print.teachers-payments', [
                'teacher' => (object)$teacherData['teacher'],
                'data' => $teacherData['payments'],
                'title' => __('Teacher Payment Report'),
                'username' => auth()->user()->name,
                'start_date' => $this->start_date,
                'end_date' => $this->end_date,
                'isSinglePage' => false
            ])->render();

            $mpdf->WriteHTML($html);
        }

        $pdfContent = $mpdf->Output('', 'S');
        $pdfBase64 = base64_encode($pdfContent);
        $fileName = __('Teacher Payment Report') . '.pdf';
        $this->dispatch('showPdf', ['pdfData' => $pdfBase64, 'fileName' => $fileName]);
    }

    public function render(): View
    {
        $teacherPayments = $this->teacherPayments;
        $this->dispatch('updatePrintData', $teacherPayments);
        
        return view('admin.livewire.reports.teachers-payments-report', [
            'records' => $teacherPayments
        ]);
    }
}