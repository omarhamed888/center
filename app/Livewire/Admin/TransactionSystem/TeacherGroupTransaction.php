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
        $teachers,
        $rows = [];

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
            'status',
            'rows'
        ]);
    }

    public function getMonthsBetween()
    {
        if ($this->academic_year_id) {
            $academic_year = $this->academicYearRepository->findById($this->academic_year_id);
            $start = Carbon::parse($academic_year->start_date)->startOfMonth();
            $end = Carbon::parse($academic_year->end_date)->endOfMonth(); 
            $transactions = $this->transactionsRepository->getAll()->where('academic_year_id', $this->academic_year_id)->pluck('billing_month')->toArray();
            $this->billingMonths = [];
            
            while ($start <= $end) {
                $monthKey = $start->format('Y-m');
                $monthName = $this->getMonthName($monthKey);
                
                if (!in_array($monthKey, $transactions)) {
                    $this->billingMonths[$monthKey] = $monthName;
                }
                $start->addMonth(); 
            }
        } else {
            $this->resetComponentData();
            $this->reset([ 
                'billingMonth'
            ]);
        }
    }

    public function getMonthName($billingMonth)
    {
        $monthNumber = (int) Carbon::parse($billingMonth)->format('m');
        return YEAR_MONTHS[$monthNumber - 1];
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
                $this->rows[] = [
                    'teacher_id'   => $transaction->teacher_id,
                    'group_id'     => $transaction->group_id,
                    'subject_id'   => $transaction->subject_id,
                    'teacher_name' => $transaction->teacher->name ?? null,
                    'teacher_code' => $transaction->teacher->code ?? null,
                    'group_name'   => $transaction->group->name ?? null,
                    'subject_name' => $transaction->subject->name ?? null,
                    'amount'       => $transaction->amount ?? 0,
                    'payment_type' => $transaction->payment_type,
                    'paid'         => floatval($transaction->paid ?? 0),
                    'bonus'        => $transaction->bonus,
                    'discounted'   => $transaction->discounted,
                    'status'       => $transaction->payment_status_id,
                    'payment_date' => $transaction->payment_date->format('Y-m-d'),
                ];
            }
        } else {
            foreach ($this->teachers as $teacher) {
                if ($teacher->employment_type === 'full_time') {
                    $this->rows[] = [
                        'teacher_id'   => $teacher->id,
                        'group_id'     => null,
                        'subject_id'   => null,
                        'teacher_name' => $teacher->name,
                        'teacher_code' => $teacher->code,
                        'group_name'   => '-',
                        'subject_name' => '-',
                        'amount'       => $teacher->salary,
                        'payment_type' => $teacher->employment_type,
                        'paid'         => floatval($teacher->salary),
                        'bonus'        => 0.00,
                        'discounted'   => 0.00,
                        'status'       => 4,
                        'payment_date' => '-',
                    ];
                } elseif ($teacher->employment_type === 'part_time') {
                    foreach ($teacher->groupTeacherSubjects as $groupTeacherSubject) {
                        $this->rows[] = [
                            'teacher_id'   => $teacher->id,
                            'group_id'     => $groupTeacherSubject->group_id,
                            'subject_id'   => $groupTeacherSubject->subject_id,
                            'teacher_name' => $teacher->name,
                            'teacher_code' => $teacher->code,
                            'group_name'   => $groupTeacherSubject->group->name,
                            'subject_name' => $groupTeacherSubject->subject->name,
                            'amount'       => $groupTeacherSubject->subject->payment_teacher ?? 0,
                            'payment_type' => $teacher->employment_type,
                            'paid'         => floatval($groupTeacherSubject->subject->payment_teacher ?? 0),
                            'bonus'        => 0.00,
                            'discounted'   => 0.00,
                            'status'       => 4,
                            'payment_date' => '-',
                        ];
                    }
                }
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
        if ($this->rows[$groupId]['bonus'] < 0) {
            $this->rows[$groupId]['bonus'] = 0.00;
            $this->alertMessage( __('Value should be greater than').' 0.00', 'error');
        }
        $this->rows[$groupId]['discounted'] = 0.00;
        $this->rows[$groupId]['paid'] = floatval($this->rows[$groupId]['amount'] + $this->rows[$groupId]['bonus']);
        $this->rows[$groupId]['status'] = 5;
    }

    public function changeDiscountedPayment($groupId)
    {
        $this->rows[$groupId]['bonus'] = 0.00;
        if ($this->rows[$groupId]['discounted'] < 0 || $this->rows[$groupId]['discounted'] > floatval($this->rows[$groupId]['amount'])) {
            $this->alertMessage( __('Discounted amount should be between ').floatval($this->rows[$groupId]['amount']).' , 0.00', 'error');
                $this->rows[$groupId]['discounted'] = 0.00;
                $this->rows[$groupId]['paid'] = floatval($this->rows[$groupId]['amount']);
                $this->rows[$groupId]['status'] = 4;
        } else {
            $this->rows[$groupId]['status'] = 2;
            $this->rows[$groupId]['paid'] = floatval($this->rows[$groupId]['amount']) - $this->rows[$groupId]['discounted'];
        }
    }

    public function changeStatus($groupId)
    {
        if ($this->rows[$groupId]['status'] != 2) {
            $this->rows[$groupId]['bonus'] = 0.00;
            $this->rows[$groupId]['discounted'] = 0.00;
        } if ($this->rows[$groupId]['status'] == 2) {
            $this->rows[$groupId]['discounted'] = floatval($this->rows[$groupId]['amount']) - $this->rows[$groupId]['paid'];
            $this->rows[$groupId]['bonus'] = 0.00;
        } if ($this->rows[$groupId]['status'] == 4) {
            $this->rows[$groupId]['paid'] = floatval($this->rows[$groupId]['amount']);
        } if ($this->rows[$groupId]['status'] == 5) {
            $this->rows[$groupId]['discounted'] = 0.00;
            $this->rows[$groupId]['paid'] = floatval($this->rows[$groupId]['amount']);
        }
    }

    public function render(): View
    {
        if ($this->billingMonth && !$this->editMode)
            $this->results = $this->transactionsRepository->getPaidTeachers($this->academic_year_id, $this->search)->pluck('id')->toArray();
        if ($this->editMode)
            $this->results = $this->transactionsRepository->getPaidTeachers(null, $this->search)->pluck('teacher_id')->toArray();

        return view('admin.livewire.transaction-system.teacher-group-transaction');
    }
}
