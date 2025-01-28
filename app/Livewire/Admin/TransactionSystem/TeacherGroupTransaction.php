<?php

namespace App\Livewire\Admin\TransactionSystem;

use Livewire\Component;
use Livewire\Attributes\On;
use Illuminate\Contracts\View\View;
use Illuminate\Support\Facades\App;
use App\RepositoryInterface\TeacherGroupTransactionInterface;
use Carbon\Carbon;

class TeacherGroupTransaction extends Component
{
    protected $transactionsRepository, $paymentStatusRepository, $academicYearRepository;
    public 
        $editMode = false,
        $transaction = null,
        $academicYears,
        $statuses = [],
        $academic_year_id,
        $groups,
        $results = [],
        $billingMonths = [],
        $billingMonth,
        $payment_date = [],
        $amount = [],
        $paid = [],
        $bonus = [],
        $payment_type = [],
        $discounted = [],
        $status = [],
        $search,
        $teachers;

    public function __construct()
    {
        $this->transactionsRepository = app(TeacherGroupTransactionInterface::class);
        $this->paymentStatusRepository = App::make('PaymentStatusCrudRepository');
        $this->academicYearRepository = App::make('AcademicYearCrudRepository');
    }

    public function mount($transactionId = null)
    {
        $this->statuses = $this->paymentStatusRepository->getActiveRecords()->whereNotIn('id', [1, 3]);
        if ($transactionId) {
            $this->editMode = true;
            $this->transaction = $transaction = $this->transactionsRepository->findById($transactionId);
            $this->academicYears = $this->academicYearRepository->getActiveRecords()->where('id', $transaction->academic_year_id);
            $this->academic_year_id = $transaction->academic_year_id;
            $this->billingMonths[] = $this->billingMonth = $transaction->billing_month;
            $this->getTeacherBilling();
        } else {
            $this->academicYears = $this->academicYearRepository->getActiveRecords();
        }
    }

    public function resetComponentData()
    {
        $this->reset([ 
            'amount',
            'groups', 
            'search', 
            'results',
            'payment_date',
            'paid',
            'bonus',
            'payment_type',
            'discounted',
            'status'
        ]);
    }

    public function getMonthsBetween() {
        if ($this->academic_year_id) {
            $academic_year = $this->academicYearRepository->findById($this->academic_year_id);
            $start = Carbon::parse($academic_year->start_date)->startOfMonth();
            $end = Carbon::parse($academic_year->end_date)->endOfMonth(); 
            $transactions = $this->transactionsRepository->getAll()->where('academic_year_id', $this->academic_year_id)->pluck('billing_month')->toArray();
            $this->billingMonths = [];
            while ($start <= $end) {
                if (! in_array($start->format('Y-m'), $transactions))
                    $this->billingMonths[] = $start->format('Y-m'); 
                $start->addMonth(); 
            }
        } else {
            $this->resetComponentData();
            $this->reset([ 
                'billingMonth'
            ]);
        }
    }

    public function getTeacherBilling()
    {
        $this->resetComponentData();
        if ($this->billingMonth && !$this->editMode) {
            $this->teachers = $this->transactionsRepository->getPaidTeachers($this->academic_year_id);
        } elseif ($this->editMode) {
            $this->groups = $this->transactionsRepository->getTransactionDetailsGroups($this->transaction->id);
        }
        $this->setInitialValue();
    }

    public function setInitialValue()
    {
        if ($this->transaction) {
            $transactions = $this->transaction->transactions;
            foreach ($transactions as $transaction) {
                $this->amount[$transaction->group_id] = $transaction->amount;
                $this->paid[$transaction->group_id] = $transaction->paid;
                $this->bonus[$transaction->group_id] = $transaction->bonus;
                $this->discounted[$transaction->group_id] = $transaction->discounted;
                $this->status[$transaction->group_id] = $transaction->payment_status_id;
                $this->payment_date[$transaction->group_id] = $transaction->payment_date->format('Y-m-d');
            }
        } else {
            dd($this->teachers);
            foreach ($this->teachers as $key => $teacher) {
                if ($teacher->employment_type === 'full_time') { // Monthly
                    $this->amount[] = $teacher->salary;
                    $this->payment_type[] = $teacher->employment_type;
                    $this->paid[] = floatval($teacher->salary);
                    $this->bonus[] = 0.00;
                    $this->discounted[] = 0.00;
                    $this->status[] = 4;
                    $this->payment_date[] = '-';
                } elseif ($teacher->employment_type === 'part_time') { // By Group
                    foreach ($teacher->groups as $value) {
                        $this->amount[] = $teacher->salary;
                        $this->payment_type[] = $teacher->employment_type;
                        $this->paid[] = floatval($teacher->salary);
                        $this->bonus[] = 0.00;
                        $this->discounted[] = 0.00;
                        $this->status[] = 4;
                        $this->payment_date[] = '-';
                    }
                }
                /*$this->amount[$group->id] = $group->payment_teacher;
                $this->paid[$group->id] = floatval($group->payment_teacher);
                $this->bonus[$group->id] = 0.00;
                $this->discounted[$group->id] = 0.00;
                $this->status[$group->id] = 4;
                $this->payment_date[$group->id] = '-';*/
            }
                dd($this);
        }
    }

    public function alertMessage($message, $type)
    {
        $this->dispatch(
            'alert',
            ['type' => $type,  'message' => $message]
        );
    }

    public function changePaidPayment($groupId)
    {
        $this->status[$groupId] = 4;
        if ($this->paid[$groupId] > $this->amount[$groupId] || $this->paid[$groupId] < 0) {
            $this->alertMessage( __('Paid amount should be between ').floatval($this->amount[$groupId]).' , 0.00', 'error');
            $this->paid[$groupId] = floatval($this->amount[$groupId]);
            $this->discounted[$groupId] = 0.00;
        } else {
            $this->discounted[$groupId] = floatval($this->amount[$groupId] - $this->paid[$groupId]);
            if ($this->discounted[$groupId] > 0)
                $this->status[$groupId] = 2;
        }
    }

    public function changeBonusPayment($groupId)
    {
        if ($this->bonus[$groupId] < 0) {
            $this->bonus[$groupId] = 0.00;
            $this->alertMessage( __('Value should be greater than').' 0.00', 'error');
        }
        $this->discounted[$groupId] = 0.00;
        $this->paid[$groupId] = floatval($this->amount[$groupId] + $this->bonus[$groupId]);
        $this->status[$groupId] = 5;
    }

    public function changeDiscountedPayment($groupId)
    {
        $this->bonus[$groupId] = 0.00;
        if ($this->discounted[$groupId] < 0 || $this->discounted[$groupId] > floatval($this->amount[$groupId])) {
            $this->alertMessage( __('Discounted amount should be between ').floatval($this->amount[$groupId]).' , 0.00', 'error');
                $this->discounted[$groupId] = 0.00;
                $this->paid[$groupId] = floatval($this->amount[$groupId]);
                $this->status[$groupId] = 4;
        } else {
            $this->status[$groupId] = 2;
            $this->paid[$groupId] = floatval($this->amount[$groupId]) - $this->discounted[$groupId];
        }
    }

    public function changeStatus($groupId)
    {
        if ($this->status[$groupId] != 2) {
            $this->bonus[$groupId] = 0.00;
            $this->discounted[$groupId] = 0.00;
        } if ($this->status[$groupId] == 2) {
            $this->discounted[$groupId] = floatval($this->amount[$groupId]) - $this->paid[$groupId];
            $this->bonus[$groupId] = 0.00;
        } if ($this->status[$groupId] == 4) {
            $this->paid[$groupId] = floatval($this->amount[$groupId]);
        } if ($this->status[$groupId] == 5) {
            $this->discounted[$groupId] = 0.00;
            $this->paid[$groupId] = floatval($this->amount[$groupId]);
        }
    }

    public function render(): View
    {
        if ($this->billingMonth && !$this->editMode)
            $this->results = $this->transactionsRepository->getPaidTeachers($this->academic_year_id, $this->search)->pluck('teacher_id')->toArray();
        if ($this->editMode)
            $this->results = $this->transactionsRepository->getPaidTeachers(null, $this->search)->pluck('teacher_id')->toArray();

        return view('admin.livewire.transaction-system.teacher-group-transaction');
    }
}
