<?php

namespace App\Http\Controllers\Admin\FinancialManagement;

use App\Http\Controllers\Controller;
use App\Http\Requests\FinancialManagement\StudentTransactionRequest;
use Illuminate\Http\Request;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\App;
use Illuminate\Routing\Controllers\HasMiddleware;
use Illuminate\Routing\Controllers\Middleware;
use App\RepositoryInterface\StudentTransactionInterface;
use Illuminate\View\View;
use DataTables;

class StudentTransactionController extends Controller implements HasMiddleware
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

    public function __construct(StudentTransactionInterface $transactionsRepository)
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
                    return view('admin.pages.financial-management.student-transactions.partials.actions', ['student_id' => $row->student_id, 'group_id' => $row->group_id]);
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
    public function store(StudentTransactionRequest $request): RedirectResponse
    {
        try {
            $recordId = $this->transactionsRepository->create($request->validated());
            toastr()->success(__('Record successfully created.'));
        } catch (\Exception $e) {
            toastr()->error(__('Something went wrong.'));
        }
        if ($request->save == 'new') {
            return redirect()->route(auth()->getDefaultDriver().'.student-transactions.create');
        } elseif ($request->save == 'close') {
            return redirect()->route(auth()->getDefaultDriver() . '.student-transactions.index');
        }
        return redirect()->route(auth()->getDefaultDriver().'.student-transactions.edit', $recordId);
    }

    public function edit($group_id, $student_id)
    {
        // $transaction = $this->transactionsRepository->findById($id);
        return view('admin.pages.financial-management.student-transactions.edit', compact('group_id', 'student_id'));
    }

    /**
     * Update the specified resource in storage.
     */
    public function update(StudentTransactionRequest $request, $id): RedirectResponse
    {
        try {
            $this->transactionsRepository->update($id, $request->validated());
            toastr()->success(__('Record successfully updated.'));
        } catch (\Exception $e) {
            dd($e);
            toastr()->error(__('Something went wrong.'));
        }

        if ($request->save == 'new') {
            return redirect()->route(auth()->getDefaultDriver().'.student-transactions.edit.create');
        } elseif ($request->save == 'close') {
            return redirect()->route(auth()->getDefaultDriver() . '.student-transactions.edit.index');
        }
        return redirect()->back();
    }

    /**
     * Remove the specified resource from storage.
     */
    public function destroy($group_id, $student_id): RedirectResponse
    {
        try {
            $this->transactionsRepository->delete($id);
            toastr()->success(__('Record successfully deleted.'));
        } catch (\Exception $e) {
            toastr()->error(__('Something went wrong.'));
        }
        return redirect()->back();
    }

    public function storeStudentTransaction(StudentTransactionRequest $request): RedirectResponse
    {
        
    }

    public function editStudentTransaction($id)
    {
        dd($id);
        $transaction = $this->transactionsRepository->findById($id);
        return view('admin.pages.financial-management.student-transactions.edit', compact('transaction'));
    }

}
