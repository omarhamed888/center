<?php

namespace App\Http\Controllers\Admin\FinancialManagement;

use App\Authorization\Exceptions\NestAuthorizationSessionRejected;
use App\Http\Controllers\Controller;
use App\Http\Requests\FinancialManagement\ExpensesRequest;
use App\Models\Finance;
use App\NestApi\NestAdminApiClient;
use App\NestApi\NestFinancialsAdminBridge;
use DataTables;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Routing\Controllers\HasMiddleware;
use Illuminate\Routing\Controllers\Middleware;
use Illuminate\Support\Facades\App;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;

class ExpensesController extends Controller implements HasMiddleware
{
    use NestFinancialsAdminBridge;

    protected $financesRepository, $expensesTypeRepository;

    public static function middleware(): array
    {
        return [
            new Middleware('permission:View Expenses', only: ['index']),
            new Middleware('permission:Create Expenses', only: ['store']),
            new Middleware('permission:Edit Expenses', only: ['update']),
            new Middleware('permission:Delete Expenses', only: ['destroy']),
        ];
    }

    public function __construct()
    {
        $this->financesRepository = App::make('financesCrudRepository');
        $this->expensesTypeRepository = App::make('ExpensesTypeCrudRepository');
    }

    /**
     * Display a listing of the resource.
     */
    public function index(Request $request)
    {
        if ($request->ajax()) {
            if ($this->nestFinancialsEnabled()) {
                $finances = $this->nestExpensesListRows($request);

                return DataTables::of($finances)
                    ->addColumn('actions', 'admin.pages.financial-management.expenses.partials.actions')
                    ->rawColumns(['actions'])
                    ->make(true);
            }

            $finances = $this->financesRepository->getAll();

            return DataTables::of($finances)
                ->addColumn('actions', 'admin.pages.financial-management.expenses.partials.actions')
                ->rawColumns(['actions'])
                ->make(true);
        }

        return view('admin.pages.financial-management.expenses.index');
    }

    public function create()
    {
        $expensesTypes = $this->expensesTypeRepository->getActiveRecords();

        return view('admin.pages.financial-management.expenses.create', compact('expensesTypes'));
    }

    /**
     * Store a newly created resource in storage.
     */
    public function store(ExpensesRequest $request): RedirectResponse
    {
        try {
            if ($this->nestFinancialsEnabled()) {
                $created = app(NestAdminApiClient::class)->post(
                    $request,
                    'financials/expenses',
                    $this->nestExpenseMutationBody($request->validated()),
                );
                $financeId = $created['id'] ?? null;
            } else {
                $finance = $this->financesRepository->create($request->validated());
                $financeId = $finance->id;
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
            return redirect()->route(auth()->getDefaultDriver().'.expences.create');
        } elseif ($request->save == 'close') {
            return redirect()->route(auth()->getDefaultDriver().'.expences.index');
        }

        return redirect()->route(auth()->getDefaultDriver().'.expences.edit', $financeId);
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
            if ($this->nestFinancialsEnabled()) {
                app(NestAdminApiClient::class)->put(
                    $request,
                    'financials/expenses/'.$finances,
                    $this->nestExpenseMutationBody($request->validated()),
                );
            } else {
                $this->financesRepository->update($finances, $request->validated());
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
            return redirect()->route(auth()->getDefaultDriver().'.expences.create');
        } elseif ($request->save == 'close') {
            return redirect()->route(auth()->getDefaultDriver().'.expences.index');
        }

        return redirect()->back();
    }

    /**
     * Remove the specified resource from storage.
     */
    public function destroy(Request $request, $id): RedirectResponse
    {
        try {
            if ($this->nestFinancialsEnabled()) {
                app(NestAdminApiClient::class)->delete($request, 'financials/expenses/'.$id);
            } else {
                $this->financesRepository->delete($id);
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
}
