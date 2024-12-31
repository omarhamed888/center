<?php

namespace App\Livewire\Admin\TransactionSystem;

use Livewire\Component;
use Livewire\Attributes\On;
use Illuminate\Contracts\View\View;
use Illuminate\Support\Facades\App;
use App\RepositoryInterface\StudentTransactionInterface;
use App\RepositoryInterface\GroupTransactionInterface;
use Carbon\Carbon;

class StudentTransaction extends Component
{
    protected $studentTransactionRepository, $groupTransactionRepository, $paymentStatusRepository;
    public 
        $editMode = false,
        $studentPays = null,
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
        $discounted = [],
        $payment_date = [],
        $payment_student = [],
        $results,
        $status = [];

    public function __construct()
    {
        $this->studentTransactionRepository = app(StudentTransactionInterface::class);
        $this->groupTransactionRepository = app(GroupTransactionInterface::class);
        $this->paymentStatusRepository = App::make('PaymentStatusCrudRepository');
    }

    public function mount($group_id = null, $student_id = null)
    {
        $this->statuses = $this->paymentStatusRepository->getActiveRecords();
        $this->groups = $this->groupTransactionRepository->getGroupsWithStudents($group_id);
        if ($group_id && $student_id) {
            $this->editMode = true;
            $this->group_id = $group_id;
            $this->student_id = $student_id;
        }
    }

    public function getGroupData()
    {
        $this->resetStudentComponentData();
        $this->dispatch('getGroupData', $this->group_id);
        if ($this->group_id && !$this->editMode) {
            $this->students = $this->studentTransactionRepository->getGroupStudents($this->group_id, $this->student_id);
            $this->dispatch('updateSelect2Options', [
                    'students' => $this->students,
                    'student_id' => $this->student_id,
                ]);
        } elseif ($this->editMode) {
            $this->getEditGroupData();
        }
    }

    #[On('getEditGroupData')]
    public function getEditGroupData()
    {
        if ($this->group_id) {
            $this->dispatch('getGroupData', $this->group_id);
            $this->students = $this->studentTransactionRepository->getGroupStudents($this->group_id, $this->student_id);
            $this->dispatch('updateSelect2Options', [
                    'students' => $this->students,
                    'student_id' => $this->student_id,
                ]);
        }
    }

    #[On('groupData')]
    public function groupData($group)
    {
        $this->selectedGroup = $group;
    }

    public function resetStudentComponentData()
    {
        $this->reset([
            'studentPays',
            'student_id',
            'selectedGroup', 
            'total',
            'students', 
            'billingMonths',
            'maxTotal',
            'paid',
            'remain',
            'discounted',
            'payment_date',
            'payment_student',
            'results',
            'status'
        ]);
        $this->dispatch('clearSelect2');
    }

    #[On('getStudentPyments')]
    public function getStudentPyments()
    {
        $this->total = '';
        if ($this->student_id && !$this->editMode) {
            $academic_year = $this->selectedGroup['academic_year'];
            $start = Carbon::parse($academic_year['start_date'])->startOfMonth();
            $end = Carbon::parse($academic_year['end_date'])->endOfMonth();

            $payments = $this->studentTransactionRepository->getStudentPayments($this->group_id, $this->student_id, $this->selectedGroup['academic_year_id']);
            $remainPyments = $this->studentTransactionRepository->getStudentPayments($this->group_id, $this->student_id, $this->selectedGroup['academic_year_id'], true);
            $paymentMonths = $payments->pluck('billing_month')->toArray();
            $remainPaymentMonths = $remainPyments->pluck('remain', 'billing_month')->toArray();
            $this->maxTotal = $remainPyments->sum('remain');
            
            while ($start <= $end) {
                if (!in_array($start->format('Y-m'), $paymentMonths)) {
                    if (!in_array($start->format('Y-m'), array_keys($remainPaymentMonths))) {
                        $this->maxTotal += floatval($this->selectedGroup['payment_student']);
                        $this->billingMonths[$start->format('Y-m')]['total'] = floatval($this->selectedGroup['payment_student']);
                    } else {
                        $this->billingMonths[$start->format('Y-m')]['total'] = $remainPaymentMonths[$start->format('Y-m')];
                    }
                }
                $start->addMonth(); 
            }
        } elseif ($this->editMode) {
            $this->getAllStudentPyments();
        }
    }

    public function getAllStudentPyments()
    {
        $this->studentPays = $this->studentTransactionRepository->getAllStudentPyments($this->group_id, $this->student_id, $this->selectedGroup['academic_year_id']);

        foreach ($this->studentPays as $payment) {
            $this->paid[$payment->billing_month] = $payment->paid;
            $this->remain[$payment->billing_month] = $payment->remain;
            $this->status[$payment->billing_month] = $payment->payment_status_id;
            $this->discounted[$payment->billing_month] = $payment->discounted;
        }
    }

    public function changeStudentStatus($month)
    {
        if ($this->status[$month] == 3) {
            $this->paid[$month] = 0.00;
        } if ($this->status[$month] != 2 || $this->status[$month] != 1) {
            $this->remain[$month] = 0.00;
            $this->discounted[$month] = 0.00;
        } if ($this->status[$month] == 2) {
            $this->discounted[$month] = floatval($this->payment_student[$month]) - $this->paid[$month];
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
            } else {
                $this->discounted[$month] = floatval($this->payment_student[$month]) - $this->paid[$month];
            }
        }
        else {
            if ($this->paid[$month] < 0 || $this->paid[$month] > $this->payment_student[$month]) 
                $this->alertMessage( __('Paid amount should be between ').$this->payment_student[$month].' , 0.00', 'error');
            $this->paid[$month] = $this->payment_student[$month];
            $this->remain[$month] = 0.00;
            $this->discounted[$month] = 0.00;
            $this->status[$month] = 4;
        }
        $this->total = array_sum($this->paid);
    }

    public function changeStudentRemainPayment($month)
    {
        if ($this->remain[$month] >= 0 && $this->remain[$month] <= $this->payment_student[$month]) {
            $this->paid[$month] = $this->payment_student[$month] - $this->remain[$month];
            $this->status[$month] = 1;
            $this->discounted[$month] = 0.00;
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

    public function changeStudentDiscountedPayment($month)
    {
        if ($this->discounted[$month] < 0 || $this->discounted[$month] > floatval($this->payment_student[$month])) {
                $this->alertMessage( __('Discounted amount should be between ').floatval($this->payment_student[$month]).' , 0.00', 'error');
                $this->discounted[$month] = 0.00;
                $this->paid[$month] = floatval($this->payment_student[$month]);
                $this->status[$month] = 4;
            }
        else {
            $this->status[$month] = 2;
            $this->paid[$month] = floatval($this->payment_student[$month]) - $this->discounted[$month];
            $this->remain[$month] = 0.00;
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

    public function setPaidMonths()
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
            $this->discounted[$month] = 0.00;
            $this->payment_date[$month] = '-';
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
