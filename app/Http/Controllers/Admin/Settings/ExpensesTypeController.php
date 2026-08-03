<?php

namespace App\Http\Controllers\Admin\Settings;

use App\Authorization\Exceptions\NestAuthorizationSessionRejected;
use App\Http\Controllers\Controller;
use App\Http\Requests\Settings\ExpensesTypeRequest;
use App\NestApi\NestAdminApiClient;
use App\NestApi\NestSettingsAdminBridge;
use Illuminate\Http\Request;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\App;
use Illuminate\Routing\Controllers\HasMiddleware;
use Illuminate\Routing\Controllers\Middleware;
use DataTables;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;

class ExpensesTypeController extends Controller implements HasMiddleware
{
    use NestSettingsAdminBridge;

    protected $expensesTypeRepository;

    public static function middleware(): array
    {
        return [
            new Middleware('permission:View Expenses Types', only: ['index']),
            new Middleware('permission:Create Expenses Types', only: ['store']),
            new Middleware('permission:Edit Expenses Types', only: ['update', 'changeActive']),
            new Middleware('permission:Delete Expenses Types', only: ['destroy']),
        ];
    }

    public function __construct()
    {
        $this->expensesTypeRepository = App::make('ExpensesTypeCrudRepository');
    }

    /**
     * Display a listing of the resource.
     */
    public function index(Request $request)
    {
        if( $request->ajax() ) {
            if ($this->nestSettingsEnabled()) {
                $expensesTypes = $this->nestSettingsListRows($request, 'settings/expense-types');

                return DataTables::of($expensesTypes)
                    ->addColumn('actions', 'admin.pages.settings.expenses-types.partials.actions')
                    ->addColumn('active', 'admin.pages.settings.expenses-types.partials.active')
                    ->rawColumns(['actions', 'active'])
                    ->make(true);
            }

            $expensesTypes = $this->expensesTypeRepository->getAll();
            return DataTables::of($expensesTypes)
                ->addColumn('actions', 'admin.pages.settings.expenses-types.partials.actions')
                ->addColumn('active', 'admin.pages.settings.expenses-types.partials.active')
                ->rawColumns(['actions', 'active'])
                ->make(true);
        }
        return view('admin.pages.settings.expenses-types.index');
    }

    /**
     * Store a newly created resource in storage.
     */
    public function store(ExpensesTypeRequest $request): RedirectResponse
    {
        try {
            if ($this->nestSettingsEnabled()) {
                app(NestAdminApiClient::class)->post($request, 'settings/expense-types', [
                    'name' => $request->validated()['name'],
                ]);
            } else {
                $this->expensesTypeRepository->create($request->validated());
            }
            toastr()->success(__('Record successfully created.'));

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
     * Update the specified resource in storage.
     */
    public function update(ExpensesTypeRequest $request, $expenses_type): RedirectResponse
    {
        try {
            $validated = $request->validated();
            if ($this->nestSettingsEnabled()) {
                app(NestAdminApiClient::class)->put($request, 'settings/expense-types/'.$expenses_type, [
                    'locale' => $validated['locale'],
                    'name' => $validated['name'],
                ]);
            } else {
                $this->expensesTypeRepository->update($expenses_type, $validated);
            }
            toastr()->success(__('Record successfully updated.'));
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
     * Remove the specified resource from storage.
     */
    public function destroy(Request $request, $id): RedirectResponse
    {
        try {
            if ($this->nestSettingsEnabled()) {
                app(NestAdminApiClient::class)->delete($request, 'settings/expense-types/'.$id);
            } else {
                $this->expensesTypeRepository->delete($id);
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

    public function changeActive(Request $request)
    {
        try {
            if ($this->nestSettingsEnabled()) {
                $payload = app(NestAdminApiClient::class)->post($request, 'settings/expense-types/change-active', [
                    'id' => (string) $request->id,
                    'value' => (string) $request->value,
                ], [200]);

                return response()->json($payload);
            }

            return $this->expensesTypeRepository->active($request->id, $request->value);
        } catch (NestAuthorizationSessionRejected) {
            abort(401, 'Unauthenticated.');
        } catch (HttpExceptionInterface $e) {
            throw $e;
        } catch (\Exception $e) {
            return response()->json( array('type' => 'error', 'text' => __('Something went wrong.')) );
        }
    }
}
