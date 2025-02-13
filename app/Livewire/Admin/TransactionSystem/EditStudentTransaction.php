<?php

namespace App\Livewire\Admin\TransactionSystem;

use Livewire\Component;
use Livewire\Attributes\On;
use Illuminate\Contracts\View\View;
use Illuminate\Support\Facades\App;
use App\RepositoryInterface\StudentTransactionInterface;
use App\RepositoryInterface\GroupTransactionInterface;
use Carbon\Carbon;
use App\Models\Group;
use Mpdf\Mpdf;

class EditStudentTransaction extends Component
{
    protected $studentTransactionRepository, $groupTransactionRepository, $paymentStatusRepository, $groupRepository;
    public 
        $studentPays = [],
        $student_id = null,
        $group_id, 
        $groups, 
        $students = [],
        $selectedGroup,
        $statuses, 
        $billingMonth = [],
        $paid = [],
        $remain = [],
        $discounted = [],
        $payment_date = [],
        $payment_student = [],
        $status = [];
        public $study_class;

    public function __construct()
    {
        $this->studentTransactionRepository = app(StudentTransactionInterface::class);
        $this->groupTransactionRepository = app(GroupTransactionInterface::class);
        $this->paymentStatusRepository = App::make('PaymentStatusCrudRepository');
        $this->groupRepository = App::make('GroupsCrudRepository');
    }

    public function mount($group_id = null, $student_id = null)
    {
        $this->statuses = $this->paymentStatusRepository->getActiveRecords()->whereNotIn('id', [5]);
        $this->groups = $this->groupTransactionRepository->getGroupsWithStudents($group_id);
        $this->study_class = Group::find($this->group_id)->study_class;
        $this->group_id = $group_id;
        $this->student_id = $student_id;
        $this->students = $this->studentTransactionRepository->getGroupStudents($this->group_id, $this->student_id);
        $this->selectedGroup = $this->groupRepository->findById($group_id);
        $this->getStudentPyments();
    }

    public function getStudentPyments()
    {
        $this->studentPays = $this->studentTransactionRepository->getAllStudentPyments($this->group_id, $this->student_id, $this->selectedGroup['academic_year_id']);

        foreach ($this->studentPays as $payment) {
            $this->paid[$payment->id] = $payment->paid;
            $this->billingMonth[$payment->id] = $payment->billing_month;

            $monthNumber = substr($payment->billing_month, 5, 2);
            $monthName = YEAR_MONTHS[(int)$monthNumber - 1];

            $this->billingMonth[$payment->id] = $monthName;

            $this->payment_date[$payment->id] = $payment->payment_date;
            $this->remain[$payment->id] = $payment->remain;
            $this->status[$payment->id] = $payment->payment_status_id;
            $this->discounted[$payment->id] = $payment->discounted;
            $this->payment_student[$payment->id] = $payment->amount;
        }
    }

    public function changeStatus($id)
    {
        if ($this->status[$id] == 3) {
            $this->paid[$id] = 0.00;
        } if ($this->status[$id] != 2 || $this->status[$id] != 1) {
            $this->remain[$id] = 0.00;
            $this->discounted[$id] = 0.00;
        } if ($this->status[$id] == 2) {
            $this->discounted[$id] = floatval($this->selectedGroup['payment_student']) - $this->paid[$id];
            $this->remain[$id] = 0.00;
        } if ($this->status[$id] == 4) {
            $this->paid[$id] = floatval($this->selectedGroup['payment_student']);
        } if ($this->status[$id] == 1) {
            $this->paid[$id] = 0.00;
            $this->remain[$id] = floatval($this->selectedGroup['payment_student']);
        }
    }

    public function changePaidPayment($id)
    {
        if ($this->paid[$id] >= 0 && $this->paid[$id] < floatval($this->selectedGroup['payment_student'])) {
            if ($this->status[$id] != 2) {
                $this->remain[$id] = floatval($this->selectedGroup['payment_student']) - $this->paid[$id];
                $this->status[$id] = 1;
            } else {
                $this->discounted[$id] = floatval($this->selectedGroup['payment_student']) - $this->paid[$id];
            }
        }
        else {
            if ($this->paid[$id] < 0 || $this->paid[$id] > floatval($this->selectedGroup['payment_student'])) 
                $this->alertMessage( __('Paid amount should be between ').floatval($this->selectedGroup['payment_student']).' , 0.00', 'error');
            $this->paid[$id] = floatval($this->selectedGroup['payment_student']);
            $this->remain[$id] = 0.00;
            $this->discounted[$id] = 0.00;
            $this->status[$id] = 4;
        }
    }

    public function changeRemainPayment($id)
    {
        if ($this->remain[$id] >= 0 && $this->remain[$id] <= floatval($this->selectedGroup['payment_student'])) {
            $this->paid[$id] = floatval($this->selectedGroup['payment_student']) - $this->remain[$id];
            $this->status[$id] = 1;
            $this->discounted[$id] = 0.00;
            if ($this->remain[$id] == 0) 
                $this->status[$id] = 4;
        }
        else {
            if ($this->remain[$id] < 0 || $this->remain[$id] > floatval($this->selectedGroup['payment_student'])) 
                $this->alertMessage( __('Paid amount should be between ').floatval($this->selectedGroup['payment_student']).' , 0.00', 'error');
            $this->paid[$id] = floatval($this->selectedGroup['payment_student']);
            $this->remain[$id] = 0.00;
            $this->status[$id] = 4;
        }
    }

    public function changeDiscountedPayment($id)
    {
        if ($this->discounted[$id] < 0 || $this->discounted[$id] > floatval($this->selectedGroup['payment_student'])) {
                $this->alertMessage( __('Discounted amount should be between ').floatval($this->selectedGroup['payment_student']).' , 0.00', 'error');
                $this->discounted[$id] = 0.00;
                $this->paid[$id] = floatval($this->selectedGroup['payment_student']);
                $this->status[$id] = 4;
            }
        else {
            $this->status[$id] = 2;
            $this->paid[$id] = floatval($this->selectedGroup['payment_student']) - $this->discounted[$id];
            $this->remain[$id] = 0.00;
        }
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
        $data = [
            'studentName' => $this->students->firstWhere('id', $this->student_id)->name,
            'groupName' => $this->selectedGroup['name'],
            'studentPays' => $this->studentPays,
            'billingMonth' => $this->billingMonth,
            'paid' => $this->paid,
            'payment_date' => $this->payment_date,
        ];

        \Log::info('Data being passed to the view:', $data);

        $html = view('admin.livewire.transaction-system.print-payment-bill-edit', [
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
        $fileName = __('Payment Bill') . '.pdf';
        
        $this->dispatch('showPdf', ['pdfData' => $pdfBase64, 'fileName' => $fileName]);
    }

    public function render(): View
    {
        return view('admin.livewire.transaction-system.edit-student-transaction');
    }
}
