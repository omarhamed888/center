<?php

namespace App\Livewire\Admin\TransactionSystem;

use Livewire\Component;
use Livewire\Attributes\On;
use Illuminate\Contracts\View\View;
use Illuminate\Support\Facades\App;
use App\RepositoryInterface\StudentTransactionInterface;
use App\RepositoryInterface\StudentGroupInterface;
use Carbon\Carbon;

class StudentTransaction extends Component
{
    protected $transactionsRepository, $paymentStatusRepository;
    public 
        $student_id = null,
        $group_id, 
        $groups, 
        $students = [], 
        $selectedGroup, 
        $total, 
        $maxTotal, 
        $statuses, 
        $billingMonths = [],
        $paid = [],
        $remain = [],
        $payment_student = [],
        $results,
        $status = [];


        /*$editMode = false,
        $transaction = null,
        
        $payment_date = [],
        $billingMonth;*/

    public function __construct()
    {
        $this->transactionsRepository = app(StudentTransactionInterface::class);
        $this->paymentStatusRepository = App::make('PaymentStatusCrudRepository');
    }

    public function mount($transactionId = null)
    {
        $this->statuses = $this->paymentStatusRepository->getActiveRecords();
        $this->groups = $this->transactionsRepository->getGroupsWithStudents();
    }

    public function getGroupData()
    {
        $this->resetStudentComponentData();
        $this->dispatch('getGroupData', $this->group_id);
        $this->students = $this->transactionsRepository->getGroupStudents($this->group_id);
        $this->dispatch('updateSelect2Options', $this->students);
    }

    #[On('groupData')]
    public function groupData($group)
    {
        $this->selectedGroup = $group;
    }

    public function resetStudentComponentData()
    {
        $this->reset([
            'student_id',
            'selectedGroup', 
            'total',
            'students', 
            'billingMonths',
            'maxTotal',
            'paid',
            'remain',
            'payment_student',
            'results',
            'status'
        ]);
    }

    #[On('getStudentPyments')]
    public function getStudentPyments()
    {
        $this->total = '';
        if ($this->student_id) {
            $academic_year = $this->selectedGroup['academic_year'];
            $start = Carbon::parse($academic_year['start_date'])->startOfMonth();
            $end = Carbon::parse($academic_year['end_date'])->endOfMonth();

            $payments = $this->transactionsRepository->getStudentPayments($this->group_id, $this->student_id, $this->selectedGroup['academic_year_id']);
            $remainPyments = $this->transactionsRepository->getStudentPayments($this->group_id, $this->student_id, $this->selectedGroup['academic_year_id'], true);
            $paymentMonths = $payments->pluck('billing_month')->toArray();
            $remainPaymentMonths = $remainPyments->pluck('remain', 'billing_month')->toArray();
            $this->maxTotal = $remainPyments->sum('remain');
            
            while ($start <= $end) {
                if (!in_array($start->format('Y-m'), $paymentMonths)) {
                    if (!in_array($start->format('Y-m'), array_keys($remainPaymentMonths))) {
                        $this->maxTotal += $this->selectedGroup['payment_student'];
                        $this->billingMonths[$start->format('Y-m')]['total'] = $this->selectedGroup['payment_student'];
                    } else {
                        $this->billingMonths[$start->format('Y-m')]['total'] = $remainPaymentMonths[$start->format('Y-m')];
                    }
                }
                $start->addMonth(); 
            }
        }
    }

    public function changeStudentStatus($month)
    {
        if ($this->status[$month] == 3) {
            $this->paid[$month] = 0.00;
        } if ($this->status[$month] != 2 || $this->status[$month] != 1) {
            $this->remain[$month] = 0.00;
        } if ($this->status[$month] == 4) {
            $this->paid[$month] = $this->payment_student[$month];
        } if ($this->status[$month] == 1) {
            $this->paid[$month] = 0.00;
            $this->remain[$month] = $this->payment_student[$month];
        }
        $this->total = array_sum($this->paid);
    }

    public function changeStudentPaidPayment($month)
    {
        if ($this->paid[$month] >= 0 && $this->paid[$month] < $this->payment_student[$month]) {
            if ($this->status[$month] != 2) {
                $this->remain[$month] = $this->payment_student[$month] - $this->paid[$month];
                $this->status[$month] = 1;
            }
        }
        else {
            if ($this->paid[$month] < 0 || $this->paid[$month] > $this->payment_student[$month]) 
                $this->alertMessage( __('Paid amount should be between ').$this->payment_student[$month].' , 0.00', 'error');
            $this->paid[$month] = $this->payment_student[$month];
            $this->remain[$month] = 0.00;
            $this->status[$month] = 4;
        }
        $this->total = array_sum($this->paid);
    }

    public function changeStudentRemainPayment($month)
    {
        if ($this->remain[$month] >= 0 && $this->remain[$month] <= $this->payment_student[$month]) {
            $this->paid[$month] = $this->payment_student[$month] - $this->remain[$month];
            $this->status[$month] = 1;
            if ($this->remain[$month] == 0) 
                $this->status[$month] = 4;
        }
        else {
            if ($this->remain[$month] < 0 || $this->remain[$month] > $this->payment_student[$month]) 
                $this->alertMessage( __('Paid amount should be between ').$this->payment_student[$month].' , 0.00', 'error');
            $this->paid[$month] = $this->payment_student[$month];
            $this->remain[$month] = 0.00;
            $this->status[$month] = 4;
        }
        $this->total = array_sum($this->paid);
    }

    public function alertMessage($message, $type)
    {
        $this->dispatch(
            'alert',
            ['type' => $type,  'message' => $message]
        );
    }

    public function setPaidMoths()
    {
        if ($this->total > $this->maxTotal || $this->total < 0) {
            $this->total = 0;
            return $this->alertMessage(__('Max total paid should not be between ').$this->maxTotal.', 1', 'error');
        }
        $this->results = $this->distributePayment($this->total, $this->billingMonths);
    }

    public function distributePayment($paymentAmount, $months) {
        $result = [];
        $remaining = $paymentAmount;

        foreach ($months as $month => $value) {
            if ($remaining <= 0) {
                break;
            }

            $this->payment_student[$month] = $value['total'];
            if ($remaining >= $value['total']) {
                $result[] = [
                    'month' => $month,
                    'paid' => $value['total'],
                    'remaining' => 0,
                ];
                $this->paid[$month] = $value['total'];
                $this->remain[$month] = 0.00;
                $this->status[$month] = 4;
                $remaining -= $value['total'];
            } else {
                $result[] = [
                    'month' => $month,
                    'paid' => $remaining,
                    'remaining' => $value['total'] - $remaining,
                ];
                $this->paid[$month] = $remaining;
                $this->remain[$month] = $value['total'] - $remaining;
                $this->status[$month] = 1;
                $remaining = 0;
            }
        }

        return $result;
    }

    public function render(): View
    {
        return view('admin.livewire.transaction-system.student-transaction');
    }
}
