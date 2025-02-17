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
use App\Models\StudentGroup;
use App\Models\Student;
use Mpdf\Mpdf;

class CreateStudentTransaction extends Component
{
    protected $studentTransactionRepository, $groupTransactionRepository, $paymentStatusRepository, $studyClassRepository;
    public 
        $student_id = null,
        $group_id, 
        $groups, 
        $filteredGroups = [],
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
        $status = [],
        $study_classes = [], 
        $selectedClass = null;

    public function __construct()
    {
        $this->studentTransactionRepository = app(StudentTransactionInterface::class);
        $this->groupTransactionRepository = app(GroupTransactionInterface::class);
        $this->paymentStatusRepository = App::make('PaymentStatusCrudRepository');
        $this->studyClassRepository = App::make('StudyClassCrudRepository');
    }

    public function mount()
    {
        $this->statuses = $this->paymentStatusRepository->getActiveRecords()->whereNotIn('id', [5]);
        // $this->groups = $this->groupTransactionRepository->getGroupsWithStudents();
        $this->study_classes = $this->studyClassRepository->getActiveRecords();
    }

    public function selectStudyClass($studyClassId)
    {
        $this->reset(['group_id', 'student_id', 'groups', 'students']);

        $currentAcademicYear = getCurrentAcademicYear();

        if ($currentAcademicYear) {
            $this->filteredGroups  = Group::withTranslation()
                ->with(['group_sessions'])
                ->where('study_class_id', $studyClassId)
                ->where('academic_year_id', $currentAcademicYear)
                ->get();
        } else {
            $this->groups = [];
        }
    }

    public function getStudentsByStudyClass($studyClassId, $groupId = null)
    {
        $currentAcademicYear = getCurrentAcademicYear();

        if ($currentAcademicYear) {
            $query = Student::whereHas('student_group', function ($query) use ($studyClassId, $currentAcademicYear) {
                $query->where('academic_year_id', $currentAcademicYear)
                    ->whereHas('group', function ($q) use ($studyClassId) {
                        $q->where('study_class_id', $studyClassId);
                    });
            });

            if ($groupId) {
                $query->whereHas('student_group', function ($q) use ($groupId) {
                    $q->where('group_id', $groupId);
                });
            }

            $this->students = $query->get();
        } else {
            $this->students = [];
        }
    }

    public function getGroupData()
    {
        $this->resetStudentComponentData();
        $currentAcademicYear = getCurrentAcademicYear();

        if ($currentAcademicYear) {
            $this->filteredGroups  = Group::withTranslation()
                ->with(['group_sessions'])
                ->where('study_class_id', $this->selectedClass)
                ->where('academic_year_id', $currentAcademicYear)
                ->get();
        } else {
            $this->groups = [];
        }

        $this->dispatch('getGroupData', $this->group_id);

        $this->getStudentsByStudyClass($this->selectedClass, $this->group_id);

        $this->dispatch('updateSelect2Options', [
            'students' => $this->students,
            'student_id' => $this->student_id,
            'filteredGroups' => $this->filteredGroups,
        ]);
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
        if ($this->student_id) {
            if ($this->selectedGroup) {
                $academic_year = $this->selectedGroup['academic_year'];
            } else {
                $studyClass = $this->studyClassRepository->findById($this->selectedClass);
                if ($studyClass) {
                    $group = $studyClass->groups()->whereHas('student_group', function ($query) {
                        $query->where('student_id', $this->student_id);
                    })->first();

                    if ($group) {
                        $academic_year = $group->academic_year;
                        $group_id = $group->id;
                        $this->selectedGroup = $group;
                    }
                }
            }

            if (isset($academic_year)) {
                $start = Carbon::parse($academic_year['start_date'])->startOfMonth();
                $end = Carbon::parse($academic_year['end_date'])->endOfMonth();

                $enrollmentDate = StudentGroup::where('student_id', $this->student_id)
                    ->whereHas('group', function ($query) {
                        $query->where('study_class_id', $this->selectedClass);
                    })
                    ->value('created_at');
                if ($enrollmentDate) {
                    $enrollmentDate = Carbon::parse($enrollmentDate)->startOfMonth();
                    if ($enrollmentDate->gt($start)) {
                        $start = $enrollmentDate;
                    }
                }

                $payments = $this->studentTransactionRepository->getStudentPayments($this->group_id, $this->student_id, $academic_year['id']);
                $remainPyments = $this->studentTransactionRepository->getStudentPayments($this->group_id, $this->student_id, $academic_year['id'], true);
                $paymentMonths = $payments->pluck('billing_month')->toArray();
                $remainPaymentMonths = $remainPyments->pluck('remain', 'billing_month')->toArray();
                $this->maxTotal = $remainPyments->sum('remain');

                $student = Student::find($this->student_id);
                $defaultPaymentStatus = $student->payment_status_id;

                while ($start <= $end) {
                    $monthKey = $start->format('Y-m');
                    if (!in_array($monthKey, $paymentMonths)) {
                        if (!in_array($monthKey, array_keys($remainPaymentMonths))) {
                            $this->maxTotal += floatval($this->selectedGroup['payment_student']);
                            $this->billingMonths[$monthKey]['total'] = floatval($this->selectedGroup['payment_student']);
                        } else {
                            $this->billingMonths[$monthKey]['total'] = $remainPaymentMonths[$monthKey];
                        }
                        // $this->status[$monthKey] = $defaultPaymentStatus;
                    }
                    $start->addMonth();
                }
            }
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

    public function distributePayment($paymentAmount, $months)
    {
        $result = [];
        $remaining = $paymentAmount;

        $student = Student::find($this->student_id);
        $defaultPaymentStatus = $student->payment_status_id;

        foreach ($months as $month => $value) {
            if ($remaining <= 0) {
                break;
            }

            $this->payment_student[$month] = $value['total'];
            $this->discounted[$month] = 0.00;
            $this->payment_date[$month] = '-';

            $monthNumber = (int)substr($month, 5, 2);
            $monthName = YEAR_MONTHS[$monthNumber - 1];

            if ($remaining >= $value['total']) {
                $result[] = [
                    'month' => $month,
                    'month_name' => $monthName,
                    'paid' => $value['total'],
                    'remaining' => 0,
                ];
                $this->paid[$month] = $value['total'];
                $this->remain[$month] = 0.00;
                $this->status[$month] = $defaultPaymentStatus;
                $remaining -= $value['total'];
            } else {
                $result[] = [
                    'month' => $month,
                    'month_name' => $monthName,
                    'paid' => $remaining,
                    'remaining' => $value['total'] - $remaining,
                ];
                $this->paid[$month] = $remaining;
                $this->remain[$month] = $value['total'] - $remaining;
                $this->status[$month] = $defaultPaymentStatus;
                $remaining = 0;
            }
        }

        return $result;
    }

    public function generatePdf()
    {
        $data = [
            'studentName' => $this->students->firstWhere('id', $this->student_id)->name,
            // 'groupName' => $this->selectedGroup['name'],
            'results' => $this->results,
            'paid' => $this->paid,
            'payment_student' => $this->payment_student,
        ];

        $html = view('admin.livewire.transaction-system.print-payment-bill-create', [
            'data' => $data,
            'title' => __('Payment Bill'),
            'username' => auth()->user()->name,
        ])->render();

        $mpdf = new Mpdf([
            'mode' => 'utf-8',
            'format' => 'A4',
            'default_font' => 'dejavusans',
        ]);
        $mpdf->WriteHTML($html);
        $pdfContent = $mpdf->Output('', 'S');
        $pdfBase64 = base64_encode($pdfContent);
        $fileName = __('Payment Bill') . '.pdf';
        $this->dispatch('showPdf', ['pdfData' => $pdfBase64, 'fileName' => $fileName]);
    }

    public function render(): View
    {
        return view('admin.livewire.transaction-system.create-student-transaction');
    }
}
