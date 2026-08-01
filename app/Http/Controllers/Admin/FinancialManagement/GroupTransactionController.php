<?php

namespace App\Http\Controllers\Admin\FinancialManagement;

use App\Http\Controllers\Controller;
use App\Http\Requests\FinancialManagement\GroupTransactionRequest;
use Illuminate\Http\Request;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\App;
use Illuminate\Routing\Controllers\HasMiddleware;
use Illuminate\Routing\Controllers\Middleware;
use App\RepositoryInterface\GroupTransactionInterface;
use Illuminate\View\View;
use DataTables;
use Mpdf\Mpdf;
use App\Models\Student;
use App\Models\Group;
use Illuminate\Support\Facades\Storage;

class GroupTransactionController extends Controller implements HasMiddleware
{
    protected $transactionsRepository;

    public static function middleware(): array
    {
        return [
            new Middleware('permission:View Student Transactions', only: ['index']),
            new Middleware('permission:Create Student Transactions', only: ['create', 'store']),
            new Middleware('permission:Edit Student Transactions', only: ['edit', 'update']),
            new Middleware('permission:Delete Student Transactions', only: ['destroy']),
        ];
    }

    public function __construct(GroupTransactionInterface $transactionsRepository)
    {
        $this->transactionsRepository = $transactionsRepository;
    }

    /**
     * Display a listing of the resource.
     */
    public function index(Request $request)
    {
        if( $request->ajax() ) {
            $data = $this->transactionsRepository->getAll();
            return DataTables::of($data)
                ->addColumn('actions', function ($row) {
                    return view('admin.pages.financial-management.group-transactions.partials.actions', [
                        'id' => $row->id,
                        'canManage' => $row->group !== null,
                    ]);
                })
                ->rawColumns(['actions'])
                ->make(true);
        }
        return view('admin.pages.financial-management.group-transactions.index');
    }

    public function create(): View
    {
        return view('admin.pages.financial-management.group-transactions.create');
    }


    /**
     * Store a newly created resource in storage.
     */
    public function store(GroupTransactionRequest $request): RedirectResponse
{
    try {
        $recordId = $this->transactionsRepository->create($request->validated());
        toastr()->success(__('Record successfully created.'));

        $groupId = $request->input('group_id');
        $paidStudents = $request->input('paid');

        // $this->generateAndPrintPdf($groupId, $paidStudents);

    } catch (\Exception $e) {
        // dd($e);
        toastr()->error(__('Something went wrong.'));
    }

    if ($request->save == 'new') {
        return redirect()->route(auth()->getDefaultDriver().'.group-transactions.create');
    } elseif ($request->save == 'close') {
        return redirect()->route(auth()->getDefaultDriver() . '.group-transactions.index');
    }
    return redirect()->route(auth()->getDefaultDriver().'.group-transactions.edit', $recordId);
}

    public function edit($id)
    {
        $transaction = $this->transactionsRepository->findById($id);

        if (!$transaction->group) {
            toastr()->error(__('Cannot manage this transaction because its group no longer exists.'));

            return redirect()->route(auth()->getDefaultDriver() . '.group-transactions.index');
        }

        return view('admin.pages.financial-management.group-transactions.edit', compact('transaction'));
    }

    /**
     * Update the specified resource in storage.
     */
    public function update(GroupTransactionRequest $request, $id): RedirectResponse
    {
        try {
            $this->transactionsRepository->update($id, $request->validated());
            toastr()->success(__('Record successfully updated.'));

            $groupId = $request->input('group_id');
            $paidStudents = $request->input('paid');

            // $this->generateAndPrintPdf($groupId, $paidStudents);

        } catch (\Exception $e) {
            toastr()->error(__('Something went wrong.'));
        }

        if ($request->save == 'new') {
            return redirect()->route(auth()->getDefaultDriver().'.group-transactions.create');
        } elseif ($request->save == 'close') {
            return redirect()->route(auth()->getDefaultDriver() . '.group-transactions.index');
        }
        return redirect()->back();
    }

    /**
     * Remove the specified resource from storage.
     */
    public function destroy($id): RedirectResponse
    {
        try {
            $this->transactionsRepository->delete($id);
            toastr()->success(__('Record successfully deleted.'));
        } catch (\Exception $e) {
            toastr()->error(__('Something went wrong.'));
        }
        return redirect()->back();
    }

    /**
     * Print PDF for a specific transaction.
     */
    public function print($id)
    {
        try {
            $transaction = $this->transactionsRepository->findById($id);
            $group = $transaction->group;

            if (!$group) {
                toastr()->error(__('Cannot print this transaction because its group no longer exists.'));

                return redirect()->route(auth()->getDefaultDriver() . '.group-transactions.index');
            }

            $billingMonth = $transaction->billing_month;
            
            $paidStudents = [];
            foreach ($transaction->transactions as $transactionDetail) {
                $paidStudents[$transactionDetail->student_id] = $transactionDetail->paid;
            }

            $mpdf = new Mpdf([
                'mode' => 'utf-8',
                'format' => 'A4',
                'default_font' => 'dejavusans',
                'margin_left' => 10,
                'margin_right' => 10,
                'margin_top' => 15,
                'margin_bottom' => 15,
            ]);

            $studentsData = [];
            foreach ($paidStudents as $studentId => $amount) {
                $student = Student::find($studentId);
                if (!$student) {
                    continue;
                }
                $transactions = $this->transactionsRepository->getStudentTransactions($group->id, $studentId)
                    ->where('billing_month', $billingMonth);

                $studentsData[] = [
                    'studentName' => $student->name,
                    'studentCode' => $student->code,
                    'groupName' => $group->name,
                    'transactions' => $transactions,
                ];
            }

            $html = view('admin.livewire.transaction-system.print-multiple-students-bill', [
                'studentsData' => $studentsData,
                'title' => __('Payment Bill'),
                'username' => auth()->user()->name,
            ])->render();

            $mpdf->WriteHTML($html);
            $pdfContent = $mpdf->Output('', 'S');
            
            return response($pdfContent)
                ->header('Content-Type', 'application/pdf')
                ->header('Content-Disposition', 'inline; filename="group_transaction_' . $id . '.pdf"');
            
        } catch (\Exception $e) {
            abort(500, __('Something went wrong while generating PDF.'));
        }
    }

    public function generateAndPrintPdf($groupId, $paidStudents)
    {
        $group = Group::find($groupId);
        $mpdf = new Mpdf([
            'mode' => 'utf-8',
            'format' => 'A4',
            'default_font' => 'dejavusans',
            'margin_left' => 10,
            'margin_right' => 10,
            'margin_top' => 15,
            'margin_bottom' => 15,
        ]);

        $studentsData = [];
        foreach ($paidStudents as $studentId => $amount) {
            $student = Student::find($studentId);
            $transactions = $this->transactionsRepository->getStudentTransactions($groupId, $studentId);

            $studentsData[] = [
                'studentName' => $student->name,
                'studentCode' => $student->code,
                'groupName' => $group->name,
                'transactions' => $transactions,
            ];
        }

        $html = view('admin.livewire.transaction-system.print-multiple-students-bill', [
            'studentsData' => $studentsData,
            'title' => __('Group Payment Bill'),
            'username' => auth()->user()->name,
        ])->render();

        $mpdf->WriteHTML($html);

        $tempDirectory = storage_path('app/public/temp');
        if (!file_exists($tempDirectory)) {
            Storage::disk('public')->makeDirectory('temp');
        }

        $pdfFileName = 'bill_' . time() . '.pdf';
        $pdfPath = storage_path('app/public/temp/' . $pdfFileName);
        $mpdf->Output($pdfPath, 'F');

        $pdfUrl = Storage::disk('public')->url('temp/'.$pdfFileName);
        session()->flash('invoice_url', $pdfUrl);
    }
}
