<?php

namespace App\Livewire\Admin\Reports;

use Illuminate\Contracts\View\View;
use Illuminate\Support\Facades\App;
use App\Models\StudentTransactionDetail;
use App\Models\AcademicYear;
use App\Models\Group;
use App\Models\Student;
use Livewire\Attributes\On;
use Livewire\Component;
use Livewire\WithPagination;
use Carbon\Carbon;
use Illuminate\Pagination\Paginator;
use Illuminate\Support\Collection;
use Illuminate\Pagination\LengthAwarePaginator;
use Mpdf\Mpdf;

class StudentsPaymentsReport extends Component
{
    use WithPagination;

    protected $paymentStatusRepository;
    public 
        $statuses = [],
        $payment_status_id = 'all',
        $start_date = null,
        $end_date = null,
        $name = null;

    public $academicYears = [];
    public $selectedAcademicYearId;
    public $filteredGroups = [];
    public $selectedGroupId;
    public $perPage = 10;

    protected $paginationTheme = 'bootstrap';

    public function __construct()
    {
        $this->paymentStatusRepository = App::make('PaymentStatusCrudRepository');
    }

    public function mount()
    {
        $this->statuses = $this->paymentStatusRepository->getActiveRecords()->whereNotIn('id', [5]);
        $this->academicYears = AcademicYear::where('active', 1)
            ->withTranslation()
            ->whereHas('groups')
            ->get();
    }

    public function selectAcademicYear($id)
    {
        $this->selectedAcademicYearId = $id;
        $this->selectedGroupId = null;
        $this->resetPage();

        $this->filteredGroups = Group::withTranslation()
            ->whereHas('student_group', function ($q) use ($id) {
                $q->where('academic_year_id', $id);
            })
            ->get();
    }

    public function selectGroup($id)
    {
        $this->selectedGroupId = $id;
        $this->resetPage();
    }

    #[On('setDate')]
    public function setDate($date, $attribute)
    {
        $this->$attribute = $date;
        $this->resetPage();
    }

    public function getStudentPaymentsProperty()
    {
        $query = StudentTransactionDetail::with([
            'student', 
            'payment_status', 
            'transaction',
            'student.student_group.group'
        ]);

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

        if ($this->selectedAcademicYearId) {
            $query->whereHas('student.student_group', function($q) {
                $q->where('academic_year_id', $this->selectedAcademicYearId);
            });
        }

        if ($this->selectedGroupId) {
            $query->whereHas('student.student_group', function($q) {
                $q->where('group_id', $this->selectedGroupId);
            });
        }

        if ($this->payment_status_id && $this->payment_status_id != 'all') {
            $query->where('payment_status_id', $this->payment_status_id);
        }

        if ($this->name) {
            $query->whereHas('student', function ($q) {
                $q->where('name', 'like', '%' . $this->name . '%')
                    ->orWhere('code', 'like', '%' . $this->name . '%');
            });
        }

        return $query->get()
            ->map(function ($record) {
                if ($record->transaction) {
                    $monthNumber = substr($record->transaction->billing_month, 5, 2);
                    $monthName = YEAR_MONTHS[(int)$monthNumber - 1] ?? null;
                }
                $record->billing_month_name = $monthName ?? null;
                $record->group_name = $record->student->student_group->first()->group->name ?? null;
                return $record;
            })
            ->sortBy(function ($record) {
                return $record->student->name;
            });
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
        $payments = $this->studentPayments;
        
        $groupedPayments = $payments->groupBy('group_name');
        
        $mpdf = new Mpdf([
            'mode' => 'utf-8',
            'format' => 'A4',
            'default_font' => 'dejavusans',
            'tempDir' => storage_path('tmp'),
        ]);

        foreach ($groupedPayments as $groupName => $groupPayments) {
            // Prepare data for the group
            $studentsData = $groupPayments->groupBy('student_id')->map(function($studentPayments) {
                $student = $studentPayments->first()->student;
                
                return [
                    'student' => [
                        'id' => $student->id,
                        'name' => $student->name,
                        'code' => $student->code,
                    ],
                    'payments' => $studentPayments->map(function($payment) {
                        return [
                            'billing_month_name' => $payment->billing_month_name,
                            'payment_date' => $payment->payment_date,
                            'payment_status' => [
                                'name' => $payment->payment_status->name,
                                'color' => $payment->payment_status->color,
                            ],
                            'amount' => $payment->amount,
                            'discounted' => $payment->discounted,
                            'paid' => $payment->paid,
                            'remain' => $payment->remain,
                        ];
                    })->sortBy('payment_date')->values()
                ];
            })->sortBy('student.name')->values();

            // Calculate group totals
            $groupTotals = [
                'amount' => $groupPayments->sum('amount'),
                'discounted' => $groupPayments->sum('discounted'),
                'paid' => $groupPayments->sum('paid'),
                'remain' => $groupPayments->sum('remain'),
            ];

            // Render the group view
            $html = view('admin.pages.reports.print.students-payments', [
                'groupName' => $groupName,
                'title' => __('Student Payment Report'),
                'username' => auth()->user()->name,
                'start_date' => $this->start_date,
                'end_date' => $this->end_date,
                'selectedAcademicYear' => $this->selectedAcademicYearId ? AcademicYear::find($this->selectedAcademicYearId) : null,
                'studentsData' => $studentsData,
                'groupTotals' => $groupTotals,
                'isSinglePage' => false
            ])->render();

            $mpdf->WriteHTML($html);

            // Add page break if not the last group
            if ($groupName !== $groupedPayments->keys()->last()) {
                $mpdf->AddPage();
            }
        }

        $pdfContent = $mpdf->Output('', 'S');
        $pdfBase64 = base64_encode($pdfContent);
        $fileName = __('Student Payment Report') . '.pdf';
        $this->dispatch('showPdf', ['pdfData' => $pdfBase64, 'fileName' => $fileName]);
    }

    public function render(): View
    {
        $studentPayments = $this->studentPayments;
        $paginatedPayments = $this->paginateCollection($studentPayments, $this->perPage);
        
        $this->dispatch('updatePrintData', $studentPayments);
        
        return view('admin.livewire.reports.students-payments-report', [
            'records' => $paginatedPayments
        ]);
    }

    protected function paginateCollection($items, $perPage)
    {
        $page = Paginator::resolveCurrentPage('page') ?: 1;
        $items = $items instanceof Collection ? $items : Collection::make($items);
        
        return new LengthAwarePaginator(
            $items->forPage($page, $perPage),
            $items->count(),
            $perPage,
            $page,
            ['path' => Paginator::resolveCurrentPath()]
        );
    }
}