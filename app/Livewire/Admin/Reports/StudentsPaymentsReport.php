<?php

namespace App\Livewire\Admin\Reports;

use Illuminate\Contracts\View\View;
use Illuminate\Support\Facades\App;
use App\Models\StudentTransactionDetail;
use App\Models\AcademicYear;
use App\Models\Group;
use App\NestApi\NestReportsAdminBridge;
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
    use NestReportsAdminBridge;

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
        // PDF + print payload stay on Eloquent even when Nest powers the table.
        $query = StudentTransactionDetail::with([
            'student',
            'payment_status',
            'transaction.group',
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
            $query->whereHas('transaction', function($q) {
                $q->where('academic_year_id', $this->selectedAcademicYearId);
            });
        }

        if ($this->selectedGroupId) {
            $query->whereHas('transaction', function($q) {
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
                $record->group_name = $record->transaction?->group?->name ?? __('N/A');
                return $record;
            })
            ->sortBy(function ($record) {
                return $record->student?->name ?? '';
            });
    }

    protected function loadNestStudentPayments(): LengthAwarePaginator
    {
        if ($this->start_date && $this->end_date) {
            $start_date = Carbon::parse($this->start_date);
            $end_date = Carbon::parse($this->end_date);
            if ($end_date->lt($start_date)) {
                $this->alertMessage(__('The "To Date" must be a day after the "From Date".'), 'error');
                $this->end_date = null;

                return new LengthAwarePaginator([], 0, $this->perPage, 1);
            }
        }

        $payload = $this->nestStudentsPaymentsReport(request(), [
            'academic_year_id' => $this->selectedAcademicYearId,
            'group_id' => $this->selectedGroupId,
            'payment_status_id' => $this->payment_status_id === 'all' ? null : $this->payment_status_id,
            'name' => $this->name,
            'start_date' => $this->start_date,
            'end_date' => $this->end_date,
            'page' => $this->getPage(),
            'per_page' => $this->perPage,
        ]);

        $rows = collect($payload['data'] ?? [])->map(function (mixed $row) {
            if (! is_array($row)) {
                return (object) [];
            }

            $paymentDate = null;
            if (is_string($row['payment_date'] ?? null) && $row['payment_date'] !== '') {
                $paymentDate = Carbon::parse($row['payment_date']);
            }

            return (object) [
                'id' => (string) ($row['id'] ?? ''),
                'billing_month_name' => $row['billing_month_name'] ?? null,
                'payment_date' => $paymentDate,
                'amount' => (float) ($row['amount'] ?? 0),
                'discounted' => (float) ($row['discounted'] ?? 0),
                'paid' => (float) ($row['paid'] ?? 0),
                'remain' => (float) ($row['remain'] ?? 0),
                'student' => (object) [
                    'id' => isset($row['student_id']) ? (string) $row['student_id'] : null,
                    'name' => $row['student_name'] ?? null,
                    'code' => $row['student_code'] ?? null,
                ],
                'payment_status' => (object) [
                    'id' => isset($row['payment_status_id']) ? (string) $row['payment_status_id'] : null,
                    'name' => $row['payment_status_name'] ?? null,
                    'color' => $row['payment_status_color'] ?? '#6c757d',
                ],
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
                        'id' => $student?->id,
                        'name' => $student?->name ?? __('N/A'),
                        'code' => $student?->code ?? __('N/A'),
                    ],
                    'payments' => $studentPayments->map(function($payment) {
                        return [
                            'billing_month_name' => $payment->billing_month_name,
                            'payment_date' => $payment->payment_date,
                            'payment_status' => [
                                'name' => $payment->payment_status?->name ?? __('N/A'),
                                'color' => $payment->payment_status?->color ?? '#6c757d',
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
        if ($this->nestReportsEnabled()) {
            $paginatedPayments = $this->loadNestStudentPayments();
            $this->dispatch('updatePrintData', $paginatedPayments->items());
        } else {
            $studentPayments = $this->studentPayments;
            $paginatedPayments = $this->paginateCollection($studentPayments, $this->perPage);
            $this->dispatch('updatePrintData', $studentPayments);
        }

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
