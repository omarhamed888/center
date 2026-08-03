<?php

namespace App\Http\Controllers\Admin\FinancialManagement;

use App\Authorization\Exceptions\NestAuthorizationSessionRejected;
use App\Http\Controllers\Controller;
use App\Http\Requests\FinancialManagement\StudentTransactionRequest;
use App\Models\Group;
use App\Models\Student;
use App\NestApi\NestAdminApiClient;
use App\NestApi\NestFinancialsAdminBridge;
use App\RepositoryInterface\StudentTransactionInterface;
use DataTables;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Routing\Controllers\HasMiddleware;
use Illuminate\Routing\Controllers\Middleware;
use Illuminate\Support\Facades\Storage;
use Illuminate\View\View;
use Mpdf\Mpdf;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;

class StudentTransactionController extends Controller implements HasMiddleware
{
    use NestFinancialsAdminBridge;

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

    public function __construct(StudentTransactionInterface $transactionsRepository)
    {
        $this->transactionsRepository = $transactionsRepository;
    }

    /**
     * Display a listing of the resource.
     */
    public function index(Request $request)
    {
        if ($request->ajax()) {
            if ($this->nestFinancialsEnabled()) {
                $data = $this->nestStudentTransactionListRows($request);

                return DataTables::of($data)
                    ->addColumn('actions', function ($row) {
                        return view('admin.pages.financial-management.student-transactions.partials.actions', [
                            'student_id' => $row->student_id,
                            'group_id' => $row->group_id,
                            'academic_year_id' => $row->academic_year_id,
                            'canManage' => (bool) $row->can_manage,
                        ]);
                    })
                    ->rawColumns(['actions'])
                    ->make(true);
            }

            $data = $this->transactionsRepository->getAll();

            return DataTables::of($data)
                ->addColumn('student_name', function ($row) {
                    return $row->student->name ?? '-';
                })
                ->addColumn('actions', function ($row) {
                    return view('admin.pages.financial-management.student-transactions.partials.actions', [
                        'student_id' => $row->student_id,
                        'group_id' => $row->group_id,
                        'academic_year_id' => $row->academic_year_id,
                        'canManage' => $row->student !== null && $row->group_id !== null,
                    ]);
                })
                ->rawColumns(['actions'])
                ->make(true);
        }

        return view('admin.pages.financial-management.student-transactions.index');
    }

    public function create(): View
    {
        return view('admin.pages.financial-management.student-transactions.create');
    }


    /**
     * Store a newly created resource in storage.
     */
    public function store(StudentTransactionRequest $request)
    {
        try {
            if ($this->nestFinancialsEnabled()) {
                $created = app(NestAdminApiClient::class)->post(
                    $request,
                    'financials/student-transactions',
                    $this->nestStudentTransactionCreateBody($request->validated()),
                );
                $dataReturn = [
                    $created['group_id'] ?? $request->validated()['group_id'],
                    $created['student_id'] ?? $request->validated()['student_id'],
                ];
            } else {
                $dataReturn = $this->transactionsRepository->create($request->validated());
            }
            toastr()->success(__('Record successfully created.'));
        } catch (NestAuthorizationSessionRejected) {
            abort(401, 'Unauthenticated.');
        } catch (HttpExceptionInterface $e) {
            throw $e;
        } catch (\Exception $e) {
            toastr()->error(__('Something went wrong.'));
        }
        if ($request->save == 'new') {
            return redirect()->route(auth()->getDefaultDriver().'.student-transactions.create');
        } elseif ($request->save == 'close') {
            return redirect()->route(auth()->getDefaultDriver().'.student-transactions.index');
        }

        return redirect()->route(auth()->getDefaultDriver().'.student-transactions.edit', $dataReturn);
    }

    public function edit($group_id, $student_id)
    {
        if (!Group::whereKey($group_id)->exists() || !Student::whereKey($student_id)->exists()) {
            toastr()->error(__('Cannot edit this transaction because its student or group no longer exists.'));

            return redirect()->route(auth()->getDefaultDriver() . '.student-transactions.index');
        }

        return view('admin.pages.financial-management.student-transactions.edit', compact('group_id', 'student_id'));
    }

    /**
     * Update the specified resource in storage.
     */
    public function update(StudentTransactionRequest $request, $group_id, $student_id): RedirectResponse
    {
        try {
            if ($this->nestFinancialsEnabled()) {
                app(NestAdminApiClient::class)->put(
                    $request,
                    'financials/student-transactions/'.$group_id.'/'.$student_id,
                    $this->nestStudentTransactionUpdateBody($request->validated()),
                );
            } else {
                $this->transactionsRepository->update($request->validated());
            }
            toastr()->success(__('Record successfully updated.'));
        } catch (NestAuthorizationSessionRejected) {
            abort(401, 'Unauthenticated.');
        } catch (HttpExceptionInterface $e) {
            throw $e;
        } catch (\Exception $e) {
            toastr()->error(__('Something went wrong.'));
        }

        if ($request->save == 'new') {
            return redirect()->route(auth()->getDefaultDriver().'.student-transactions.create');
        } elseif ($request->save == 'close') {
            return redirect()->route(auth()->getDefaultDriver().'.student-transactions.index');
        }

        return redirect()->back();
    }

    /**
     * Remove the specified resource from storage.
     */
    public function destroy(Request $request, $group_id, $student_id, $academic_year_id): RedirectResponse
    {
        try {
            if ($this->nestFinancialsEnabled()) {
                app(NestAdminApiClient::class)->delete(
                    $request,
                    'financials/student-transactions/'.$group_id.'/'.$student_id.'/'.$academic_year_id,
                );
            } else {
                $this->transactionsRepository->delete($group_id, $student_id, $academic_year_id);
            }
            toastr()->success(__('Record successfully deleted.'));
        } catch (NestAuthorizationSessionRejected) {
            abort(401, 'Unauthenticated.');
        } catch (HttpExceptionInterface $e) {
            throw $e;
        } catch (\Exception $e) {
            toastr()->error(__('Something went wrong.'));
        }

        return redirect()->back();
    }

    /**
     * Print PDF for a specific student transaction.
     */
    public function print($group_id, $student_id)
    {
        try {
            $student = Student::find($student_id);
            $group = Group::find($group_id);
            
            $transactions = $this->transactionsRepository->getStudentTransactions($group_id, $student_id)
                ->groupBy('billing_month')
                ->map(function ($monthTransactions) {
                    return $monthTransactions->sortByDesc('created_at')->first();
                });
            
            $mpdf = new Mpdf([
                'mode' => 'utf-8',
                'format' => 'A4',
                'default_font' => 'dejavusans',
            ]);

            $data = [
                'studentName' => $student->name ?? '-',
                'groupName' => $group->name ?? '-',
                'transactions' => $transactions,
            ];

            $html = view('admin.livewire.transaction-system.print-student-payment-bill', [
                'data' => $data,
                'title' => __('Payment Bill'),
                'username' => auth()->user()->name,
            ])->render();

            $mpdf->WriteHTML($html);
            $pdfContent = $mpdf->Output('', 'S');
            
            return response($pdfContent)
                ->header('Content-Type', 'application/pdf')
                ->header('Content-Disposition', 'inline; filename="student_transaction_' . $student_id . '_' . $group_id . '.pdf"');
            
        } catch (\Exception $e) {
            abort(500, __('Something went wrong while generating PDF.'));
        }
    }

    public function generateAndPrintPdfCreate($data)
    {
        $group = Group::find($data[0]);
        $student = Student::find($data[1]);
        $transactions = $this->transactionsRepository->getStudentTransactions($data[0], $data[1]);

        $data = [
            'studentName' => $student->name,
            'groupName' => $group->name,
            'transactions' => $transactions,
        ];

        $html = view('admin.livewire.transaction-system.print-student-payment-bill', [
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

    public function generateAndPrintPdfUpdate($data)
    {
        $student = Student::find($data['student_id']);
        $group = Group::find($data['group_id']);
        $transactions = $this->transactionsRepository->getStudentTransactions($data['group_id'], $data['student_id']);

        $data = [
            'studentName' => $student->name,
            'groupName' => $group->name,
            'transactions' => $transactions,
        ];

        $html = view('admin.livewire.transaction-system.print-student-payment-bill', [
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
