<?php

namespace App\Http\Controllers\Admin\FinancialManagement;

use App\Http\Controllers\Controller;
use App\Http\Requests\FinancialManagement\TeacherTransactionRequest;
use App\RepositoryInterface\TeacherTransactionInterface;
use Illuminate\Http\Request;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\App;
use Illuminate\Routing\Controllers\HasMiddleware;
use Illuminate\Routing\Controllers\Middleware;
use DataTables;

class TeacherTransactionController extends Controller implements HasMiddleware
{
    protected $teacherTransactionRepository;

    public static function middleware(): array
    {
        return [
            new Middleware('permission:View Teacher Transactions', only: ['index']),
            new Middleware('permission:Create Teacher Transactions', only: ['create', 'store']),
            new Middleware('permission:Edit Teacher Transactions', only: ['edit', 'update']),
            new Middleware('permission:Delete Teacher Transactions', only: ['destroy']),
        ];
    }

    public function __construct(TeacherTransactionInterface $teacherTransactionRepository)
    {
        $this->teacherTransactionRepository = $teacherTransactionRepository;
    }

    /**
     * Display a listing of the resource.
     */
    public function index(Request $request)
    {
        if( $request->ajax() ) {
            $records = $this->teacherTransactionRepository->getAll();
            return DataTables::of($records)
                ->addColumn('actions', 'admin.pages.financial-management.teacher-transactions.partials.actions')
                ->rawColumns(['actions'])
                ->make(true);
        }
        return view('admin.pages.financial-management.teacher-transactions.index');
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
