<?php

namespace App\Livewire\Admin\TransactionSystem;

use Livewire\Component;
use Livewire\Attributes\On;
use Illuminate\Contracts\View\View;
use Illuminate\Support\Facades\App;
use App\RepositoryInterface\GroupTransactionInterface;
use Carbon\Carbon;
use Mpdf\Mpdf;

class GroupTransaction extends Component
{
    protected $transactionsRepository, $paymentStatusRepository;
    public 
        $editMode = false,
        $transaction = null,
        $search = '',
        $groups, 
        $group_id, 
        $students, 
        $results = [],
        $statuses, 
        $selectedGroup, 
        $paid = [],
        $remain = [],
        $discounted = [],
        $status = [],
        $payment_date = [],
        $billingMonths = [],
        $billingMonth;

    public function __construct()
    {
        $this->transactionsRepository = app(GroupTransactionInterface::class);
        $this->paymentStatusRepository = App::make('PaymentStatusCrudRepository');
    }

    public function mount($transactionId = null)
    {
        $this->statuses = $this->paymentStatusRepository->getActiveRecords()->whereNotIn('id', [5]);
        if ($transactionId) {
            $this->editMode = true;
            $this->transaction = $transaction = $this->transactionsRepository->findById($transactionId);
            $this->groups = $this->transactionsRepository->getGroupsWithStudents($transaction->group_id);
            $this->group_id = $transaction->group_id;
            $this->selectedGroup = $transaction->group->toArray();
            $this->billingMonths[$transaction->billing_month] = $this->billingMonth = $transaction->billing_month;
            $this->getStudentBilling();
        } else {
            $this->groups = $this->transactionsRepository->getGroupsWithStudents();
        }
    }

    public function getGroupData()
    {
        $this->resetComponentData();
        $this->dispatch('getGroupData', $this->group_id);
    }

    #[On('groupData')]
    public function groupData($group)
    {
        $this->selectedGroup = $group;
        $this->getMonthsBetween();
    }

    public function resetComponentData()
    {
        $this->reset([
            'selectedGroup', 
            'students', 
            'results', 
            'search', 
            'billingMonths',
            'billingMonth',
            'paid',
            'remain',
            'discounted',
            'status',
            'payment_date'
        ]);
    }

    public function changeStatus($studentId)
    {
        if ($this->status[$studentId] == 3) {
            $this->paid[$studentId] = 0.00;
        } if ($this->status[$studentId] != 2 || $this->status[$studentId] != 1) {
            $this->remain[$studentId] = 0.00;
            $this->discounted[$studentId] = 0.00;
        } if ($this->status[$studentId] == 2) {
            $this->discounted[$studentId] = floatval($this->selectedGroup['payment_student']) - $this->paid[$studentId];
            $this->remain[$studentId] = 0.00;
        } if ($this->status[$studentId] == 4) {
            $this->paid[$studentId] = floatval($this->selectedGroup['payment_student']);
        } if ($this->status[$studentId] == 1) {
            $this->paid[$studentId] = 0.00;
            $this->remain[$studentId] = floatval($this->selectedGroup['payment_student']);
        }
    }

    public function getMonthName($billingMonth)
    {
        $monthNumber = (int) Carbon::parse($billingMonth)->format('m');
        return YEAR_MONTHS[$monthNumber - 1];
    }

    public function getMonthsBetween()
    {
        $academic_year = $this->selectedGroup['academic_year'];
        $start = Carbon::parse($academic_year['start_date'])->startOfMonth();
        $end = Carbon::parse($academic_year['end_date'])->endOfMonth();

        if (!$this->editMode) {
            $groupMonths = array_column($this->selectedGroup['student_transactions'], 'billing_month');
            $this->billingMonths = [];

            while ($start <= $end) {
                $monthKey = $start->format('Y-m');
                $monthNumber = $start->format('m');
                $monthName = YEAR_MONTHS[(int)$monthNumber - 1];

                if (!in_array($monthKey, $groupMonths)) {
                    $this->billingMonths[$monthKey] = $monthName;
                }
                $start->addMonth();
            }
        } else {
            $monthNumber = Carbon::parse($this->transaction->billing_month)->format('m');
            $monthName = YEAR_MONTHS[(int)$monthNumber - 1];
            $this->billingMonths[$this->transaction->billing_month] = $monthName;
        }
    }

    public function getStudentBilling()
    {
        if ($this->billingMonth && !$this->editMode) {
            $this->students = $this->transactionsRepository->getGroupStudents($this->group_id, $this->billingMonth);
            $this->setInitialValue();
        } elseif ($this->editMode) {
            $this->students = $this->transactionsRepository->getTransactionStudents($this->group_id, $this->billingMonth, $this->transaction->academic_year_id);
            $this->setInitialValue();
        }else {
            $this->reset([
                'students', 
                'results', 
                'search', 
                'billingMonths',
                'billingMonth',
                'paid',
                'remain',
                'discounted',
                'status',
                'payment_date'
            ]);
        }
    }

    public function setInitialValue()
    {
        foreach ($this->students as $student) {
            $transaction = $student->transactions->first();
            $paymentAmount = floatval($this->selectedGroup['payment_student']);

            if ($transaction) {
                $this->paid[$student->id] = $transaction->paid;
                $this->remain[$student->id] = $transaction->remain;
                $this->discounted[$student->id] = $transaction->discounted;
                $this->status[$student->id] = $transaction->payment_status_id;
            } else {
                $this->status[$student->id] = $student->payment_status_id;

                switch ($student->payment_status_id) {
                    case 1:
                        $this->paid[$student->id] = 0.00;
                        $this->remain[$student->id] = $paymentAmount;
                        $this->discounted[$student->id] = 0.00;
                        break;

                    case 2:
                        $this->paid[$student->id] = 0.00;
                        $this->remain[$student->id] = 0.00;
                        $this->discounted[$student->id] = $paymentAmount;
                        break;

                    case 3:
                        $this->paid[$student->id] = 0.00;
                        $this->remain[$student->id] = 0.00;
                        $this->discounted[$student->id] = 0.00;
                        break;

                    default:
                        $this->paid[$student->id] = $paymentAmount;
                        $this->remain[$student->id] = 0.00;
                        $this->discounted[$student->id] = 0.00;  
                }
            }

            $this->payment_date[$student->id] = $transaction ? $transaction->payment_date->format('Y-m-d') : '-';
        }
    }

    public function changePaidPayment($studentId)
    {
        if ($this->paid[$studentId] >= 0 && $this->paid[$studentId] < floatval($this->selectedGroup['payment_student'])) {
            if ($this->status[$studentId] != 2) {
                $this->remain[$studentId] = floatval($this->selectedGroup['payment_student']) - $this->paid[$studentId];
                $this->status[$studentId] = 1;
            } else {
                $this->discounted[$studentId] = floatval($this->selectedGroup['payment_student']) - $this->paid[$studentId];
            }
        }
        else {
            if ($this->paid[$studentId] < 0 || $this->paid[$studentId] > floatval($this->selectedGroup['payment_student'])) 
                $this->alertMessage( __('Paid amount should be between ').floatval($this->selectedGroup['payment_student']).' , 0.00', 'error');
            $this->paid[$studentId] = floatval($this->selectedGroup['payment_student']);
            $this->remain[$studentId] = 0.00;
            $this->discounted[$studentId] = 0.00;
            $this->status[$studentId] = 4;
        }
    }

    public function changeRemainPayment($studentId)
    {
        if ($this->remain[$studentId] >= 0 && $this->remain[$studentId] <= floatval($this->selectedGroup['payment_student'])) {
            $this->paid[$studentId] = floatval($this->selectedGroup['payment_student']) - $this->remain[$studentId];
            $this->status[$studentId] = 1;
            $this->discounted[$studentId] = 0.00;
            if ($this->remain[$studentId] == 0) 
                $this->status[$studentId] = 4;
        }
        else {
            if ($this->remain[$studentId] < 0 || $this->remain[$studentId] > floatval($this->selectedGroup['payment_student'])) 
                $this->alertMessage( __('Paid amount should be between ').floatval($this->selectedGroup['payment_student']).' , 0.00', 'error');
            $this->paid[$studentId] = floatval($this->selectedGroup['payment_student']);
            $this->remain[$studentId] = 0.00;
            $this->status[$studentId] = 4;
        }
    }

    public function changeDiscountedPayment($studentId)
    {
        if ($this->discounted[$studentId] < 0 || $this->discounted[$studentId] > floatval($this->selectedGroup['payment_student'])) {
                $this->alertMessage( __('Discounted amount should be between ').floatval($this->selectedGroup['payment_student']).' , 0.00', 'error');
                $this->discounted[$studentId] = 0.00;
                $this->paid[$studentId] = floatval($this->selectedGroup['payment_student']);
                $this->status[$studentId] = 4;
            }
        else {
            $this->status[$studentId] = 2;
            $this->paid[$studentId] = floatval($this->selectedGroup['payment_student']) - $this->discounted[$studentId];
            $this->remain[$studentId] = 0.00;
        }
    }

    public function alertMessage($message, $type)
    {
        $this->dispatch(
            'alert',
            ['type' => $type,  'message' => $message]
        );
    }

    public function generatePdf($studentId)
    {
        $student = $this->students->firstWhere('id', $studentId);

        $data = [
            'studentName' => $student->name,
            'groupName' => $this->selectedGroup['name'],
            'billingMonth' => $this->getMonthName($this->billingMonth),
            'paymentDate' => $this->payment_date[$studentId],
            'amount' => $this->selectedGroup['payment_student'],
            'paid' => $this->paid[$studentId],
            'remain' => $this->remain[$studentId],
            'discounted' => $this->discounted[$studentId],
            'status' => $this->status[$studentId],
        ];

        $html = view('admin.livewire.transaction-system.print-student-bill-group', [
            'data' => $data,
            'title' => __('Payment Bill'),
            'username' => auth()->user()->name,
        ])->render();

        $mpdf = new Mpdf([
            'mode' => 'utf-8',
            'format' => 'A4',
            'default_font' => 'dejavusans'
        ]);
        $mpdf->WriteHTML($html);
        $pdfContent = $mpdf->Output('', 'S');
        $pdfBase64 = base64_encode($pdfContent);
        $fileName = __('Payment Bill') . '_' . $student->name . '.pdf';

        $this->dispatch('showPdf', ['pdfData' => $pdfBase64, 'fileName' => $fileName]);
    }

    public function generateGroupPdf()
    {
        $studentsData = [];
        
        foreach ($this->students as $student) {
            if (isset($this->paid[$student->id])) {
                $studentsData[] = [
                    'studentName' => $student->name,
                    'studentCode' => $student->code,
                    'groupName' => $this->selectedGroup['name'],
                    'transactions' => collect([
                        (object) [
                            'billing_month' => $this->getMonthName($this->billingMonth),
                            'payment_date' => $this->payment_date[$student->id] ?? '',
                            'amount' => $this->selectedGroup['payment_student'],
                            'paid' => $this->paid[$student->id] ?? 0,
                            'status' => (object) ['name' => $this->getStatusName($this->status[$student->id] ?? 1)]
                        ]
                    ])
                ];
            }
        }

        $html = view('admin.livewire.transaction-system.print-multiple-students-bill', [
            'studentsData' => $studentsData,
            'title' => __('Group Payment Bill'),
            'username' => auth()->user()->name,
        ])->render();

        $mpdf = new Mpdf([
            'mode' => 'utf-8',
            'format' => 'A4',
            'default_font' => 'dejavusans',
            'margin_left' => 10,
            'margin_right' => 10,
            'margin_top' => 15,
            'margin_bottom' => 15,
        ]);
        $mpdf->WriteHTML($html);
        $pdfContent = $mpdf->Output('', 'S');
        $pdfBase64 = base64_encode($pdfContent);
        $fileName = __('Group Payment Bill') . '_' . $this->selectedGroup['name'] . '.pdf';

        $this->dispatch('showPdf', ['pdfData' => $pdfBase64, 'fileName' => $fileName]);
    }

    private function getStatusName($statusId)
    {
        $status = $this->statuses->firstWhere('id', $statusId);
        return $status ? $status->name : '';
    }

    public function render(): View
    {
        if ($this->group_id && !$this->editMode)
            $this->results = $this->transactionsRepository->getGroupStudents($this->group_id, $this->billingMonth, $this->search)->pluck('id')->toArray();
        elseif ($this->editMode)
            $this->results = $this->transactionsRepository->getTransactionStudents($this->group_id, $this->billingMonth, $this->transaction->academic_year_id, $this->search)->pluck('id')->toArray();
        return view('admin.livewire.transaction-system.group-transaction');
    }
}