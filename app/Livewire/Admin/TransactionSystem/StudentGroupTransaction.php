<?php

namespace App\Livewire\Admin\TransactionSystem;

use Livewire\Component;
use Livewire\Attributes\On;
use Illuminate\Contracts\View\View;
use Illuminate\Support\Facades\App;
use App\RepositoryInterface\StudentTransactionInterface;
use App\RepositoryInterface\StudentGroupInterface;
use Carbon\Carbon;

class StudentGroupTransaction extends Component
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
        $status = [],
        $payment_date = [],
        $billingMonths = [],
        $billingMonth;

    public function __construct()
    {
        $this->transactionsRepository = app(StudentTransactionInterface::class);
        $this->paymentStatusRepository = App::make('PaymentStatusCrudRepository');
    }

    public function mount($transactionId = null)
    {
        $this->statuses = $this->paymentStatusRepository->getActiveRecords();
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
        } if ($this->status[$studentId] == 4) {
            $this->paid[$studentId] = $this->selectedGroup['payment_student'];
        } if ($this->status[$studentId] == 1) {
            $this->paid[$studentId] = 0.00;
            $this->remain[$studentId] = $this->selectedGroup['payment_student'];
        }
    }

    public function getMonthsBetween() {
        $academic_year = $this->selectedGroup['academic_year'];
        $start = Carbon::parse($academic_year['start_date'])->startOfMonth();
        $end = Carbon::parse($academic_year['end_date'])->endOfMonth(); 
        
        if (!$this->editMode) {
            $groupMonths = array_column($this->selectedGroup['student_transactions'], 'billing_month');
            $this->billingMonths = [];
            
            while ($start <= $end) {
                if (! in_array($start->format('Y-m'), $groupMonths))
                    $this->billingMonths[] = $start->format('Y-m'); 
                $start->addMonth(); 
            }
        } else {
            $this->billingMonths[$this->transaction->billing_month] = $this->billingMonth = $this->transaction->billing_month;
        }
    }

    public function getStudentBilling()
    {
        if ($this->billingMonth) {
            $this->students = $this->transactionsRepository->getGroupStudents($this->group_id, $this->billingMonth);
            $this->setInitialValue();
        } else {
            $this->reset([
                'students', 
                'results', 
                'search', 
                'billingMonths',
                'billingMonth',
                'paid',
                'remain',
                'status',
                'payment_date'
            ]);
        }
    }

    public function setInitialValue()
    {
        foreach ($this->students as $student) {
            $transaction = $student->transactions->first();
            $this->paid[$student->id] = $transaction?$transaction->paid:$this->selectedGroup['payment_student'];
            $this->remain[$student->id] = $transaction?$transaction->remain:0.00;
            $this->status[$student->id] = $transaction?$transaction->payment_status_id:4;
            $this->payment_date[$student->id] = $transaction?$transaction->payment_date->format('Y-m-d'):'-';
        }
    }

    public function changePaidPayment($studentId)
    {
        if ($this->paid[$studentId] >= 0 && $this->paid[$studentId] < $this->selectedGroup['payment_student']) {
            if ($this->status[$studentId] != 2) {
                $this->remain[$studentId] = $this->selectedGroup['payment_student'] - $this->paid[$studentId];
                $this->status[$studentId] = 1;
            }
        }
        else {
            if ($this->paid[$studentId] < 0 || $this->paid[$studentId] > $this->selectedGroup['payment_student']) 
                $this->alertMessage( __('Paid amount should be between ').$this->selectedGroup['payment_student'].' , 0.00', 'error');
            $this->paid[$studentId] = $this->selectedGroup['payment_student'];
            $this->remain[$studentId] = 0.00;
            $this->status[$studentId] = 4;
        }
    }

    public function changeRemainPayment($studentId)
    {
        if ($this->remain[$studentId] >= 0 && $this->remain[$studentId] <= $this->selectedGroup['payment_student']) {
            $this->paid[$studentId] = $this->selectedGroup['payment_student'] - $this->remain[$studentId];
            $this->status[$studentId] = 1;
            if ($this->remain[$studentId] == 0) 
                $this->status[$studentId] = 4;
        }
        else {
            if ($this->remain[$studentId] < 0 || $this->remain[$studentId] > $this->selectedGroup['payment_student']) 
                $this->alertMessage( __('Paid amount should be between ').$this->selectedGroup['payment_student'].' , 0.00', 'error');
            $this->paid[$studentId] = $this->selectedGroup['payment_student'];
            $this->remain[$studentId] = 0.00;
            $this->status[$studentId] = 4;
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
        if ($this->group_id)
            $this->results = $this->transactionsRepository->getGroupStudents($this->group_id, $this->billingMonth, $this->search)->pluck('id')->toArray();
        return view('admin.livewire.transaction-system.student-group-transaction');
    }
}
