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
                ->addColumn('actions', 'admin.pages.financial-management.group-transactions.partials.actions')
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
        } catch (\Exception $e) {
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
        } catch (\Exception $e) {
            dd($e);
            toastr()->error(__('Something went wrong.'));
        }

        if ($request->save == 'new') {
            return redirect()->route(auth()->getDefaultDriver().'.group-transactions.edit.create');
        } elseif ($request->save == 'close') {
            return redirect()->route(auth()->getDefaultDriver() . '.group-transactions.edit.index');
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

}
