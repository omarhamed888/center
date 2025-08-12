<?php

namespace App\Http\Controllers\Admin\FinancialManagement;

use App\Http\Controllers\Controller;
use App\Http\Requests\FinancialManagement\TeacherGroupTransactionRequest;
use App\RepositoryInterface\TeacherGroupTransactionInterface;
use Illuminate\Http\Request;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\App;
use Illuminate\Routing\Controllers\HasMiddleware;
use Illuminate\Routing\Controllers\Middleware;
use Illuminate\Contracts\View\View;
use DataTables;

class TeacherGroupTransactionController extends Controller implements HasMiddleware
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

    public function __construct(TeacherGroupTransactionInterface $teacherTransactionRepository)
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
                ->addColumn('actions', 'admin.pages.financial-management.teacher-group-transactions.partials.actions')
                ->rawColumns(['actions'])
                ->make(true);
        }
        return view('admin.pages.financial-management.teacher-group-transactions.index');
    }

    public function create(): View
    {
        return view('admin.pages.financial-management.teacher-group-transactions.create');
    }


    /**
     * Store a newly created resource in storage.
     */
    public function store(TeacherGroupTransactionRequest $request): RedirectResponse
    {
        try {
            $recordId = $this->teacherTransactionRepository->create($request->validated());
            toastr()->success(__('Record successfully created.'));
        } catch (\Exception $e) {
            // dd($e);
            toastr()->error(__('Something went wrong.'));
        }
        if ($request->save == 'new') {
            return redirect()->route(auth()->getDefaultDriver().'.teacher-group-transactions.create');
        } elseif ($request->save == 'close') {
            return redirect()->route(auth()->getDefaultDriver() . '.teacher-group-transactions.index');
        }
        return redirect()->route(auth()->getDefaultDriver().'.teacher-group-transactions.edit', $recordId);
    }

    public function edit($id)
    {
        return view('admin.pages.financial-management.teacher-group-transactions.edit', compact('id'));
    }

    /**
     * Update the specified resource in storage.
     */
    public function update(TeacherGroupTransactionRequest $request, $id): RedirectResponse
    {
        try {
            $this->teacherTransactionRepository->update($id, $request->validated());
            toastr()->success(__('Record successfully updated.'));
        } catch (\Exception $e) {
            // dd($e);
            toastr()->error(__('Something went wrong.'));
        }

        if ($request->save == 'new') {
            return redirect()->route(auth()->getDefaultDriver().'.teacher-group-transactions.create');
        } elseif ($request->save == 'close') {
            return redirect()->route(auth()->getDefaultDriver() . '.teacher-group-transactions.index');
        }
        return redirect()->back();
    }

    /**
     * Remove the specified resource from storage.
     */
    public function destroy($id): RedirectResponse
    {
        try {
            $this->teacherTransactionRepository->delete($id);
            toastr()->success(__('Record successfully deleted.'));
        } catch (\Exception $e) {
            toastr()->error(__('Something went wrong.'));
        }
        return redirect()->back();
    }
}
