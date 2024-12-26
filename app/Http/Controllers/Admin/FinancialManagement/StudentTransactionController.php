<?php

namespace App\Http\Controllers\Admin\FinancialManagement;

use App\Http\Controllers\Controller;
use App\Models\StudentTransaction;
use App\Http\Requests\FinancialManagement\StudentTransactionRequest;
use Illuminate\Http\Request;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\App;
use Illuminate\Routing\Controllers\HasMiddleware;
use Illuminate\Routing\Controllers\Middleware;
use App\RepositoryInterface\StudentTransactionInterface;
use DataTables;

class StudentTransactionController extends Controller implements HasMiddleware
{
    protected $transactionsRepository;

    public static function middleware(): array
    {
        return [
            /*new Middleware('permission:View Student Transactions', only: ['index']),
            new Middleware('permission:Create Student Transactions', only: ['store']),
            new Middleware('permission:Edit Student Transactions', only: ['update']),
            new Middleware('permission:Delete Student Transactions', only: ['destroy']),*/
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
                ->addColumn('actions', 'admin.pages.financial-management.student-transactions.partials.actions')
                ->rawColumns(['actions'])
                ->make(true);
        }
        return view('admin.pages.financial-management.student-transactions.index');
    }

    public function create()
    {
        $expensesTypes = $this->expensesTypeRepository->getActiveRecords();

        return view('admin.pages.financial-management.expenses.create',compact( 'expensesTypes'));
    }


    /**
     * Store a newly created resource in storage.
     */
    public function store(ExpensesRequest $request): RedirectResponse
    {
        try {
            $finance = $this->financesRepository->create($request->validated());
            toastr()->success(__('Record successfully created.'));
        } catch (\Exception $e) {
            dd($e);
            toastr()->error(__('Something went wrong.'));
        }
        if ($request->save == 'new') {
            return redirect()->route(auth()->getDefaultDriver().'.expences.create');
        } elseif ($request->save == 'close') {
            return redirect()->route(auth()->getDefaultDriver() . '.expences.index');
        }
        return redirect()->route(auth()->getDefaultDriver().'.expences.edit', $finance->id);
    }

    public function edit($groupId)
    {
        $finance = Finance::findOrFail($groupId);

        $expensesTypes = $this->expensesTypeRepository->getActiveRecords();

        return view('admin.pages.financial-management.expenses.edit', compact('finance', 'expensesTypes'));
    }

    /**
     * Update the specified resource in storage.
     */
    public function update(ExpensesRequest $request, $finances): RedirectResponse
    {
        try {
            $this->financesRepository->update($finances, $request->validated());
            toastr()->success(__('Record successfully updated.'));
        } catch (\Exception $e) {
            dd($e);
            toastr()->error(__('Something went wrong.'));
        }

        if ($request->save == 'new') {
            return redirect()->route(auth()->getDefaultDriver().'.expences.create');
        } elseif ($request->save == 'close') {
            return redirect()->route(auth()->getDefaultDriver() . '.expences.index');
        }
        return redirect()->back();
    }

    /**
     * Remove the specified resource from storage.
     */
    public function destroy($id): RedirectResponse
    {
        try {
            $this->financesRepository->delete($id);
            toastr()->success(__('Record successfully deleted.'));
        } catch (\Exception $e) {
            dd($e->getMessage());
            toastr()->error(__('Something went wrong.'));
        }
        return redirect()->back();
    }
}
