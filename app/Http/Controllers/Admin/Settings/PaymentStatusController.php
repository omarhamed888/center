<?php

namespace App\Http\Controllers\Admin\Settings;

use App\Http\Controllers\Controller;
use App\NestApi\NestSettingsAdminBridge;
use Illuminate\Routing\Controllers\HasMiddleware;
use Illuminate\Routing\Controllers\Middleware;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\App;
use DataTables;

class PaymentStatusController extends Controller implements HasMiddleware
{
    use NestSettingsAdminBridge;

    protected $paymentStatusRepository;

    public static function middleware(): array
    {
        return [
            new Middleware('permission:View Payment Status', only: ['index']),
            // new Middleware('permission:Create Payment Status', only: ['store']),
            // new Middleware('permission:Edit Payment Status', only: ['update', 'changeActive']),
            // new Middleware('permission:Delete Payment Status', only: ['destroy']),
        ];
    }

    public function __construct()
    {
        $this->paymentStatusRepository = App::make('PaymentStatusCrudRepository');
    }

    /**
     * Display a listing of the resource.
     */
    public function index(Request $request)
    {
        if( $request->ajax() ) {
            if ($this->nestSettingsEnabled()) {
                $paymentStatus = $this->nestSettingsListRows(
                    $request,
                    'settings/payment-statuses',
                    ['id', 'name', 'active', 'color'],
                );

                return DataTables::of($paymentStatus)
                    ->addColumn('colored_name', 'admin.pages.settings.payment-status.partials.colored_name')
                    // ->addColumn('actions', 'admin.pages.settings.payment-status.partials.actions')
                    ->addColumn('active', 'admin.pages.settings.payment-status.partials.active')
                    ->rawColumns([/* 'actions', */'active', 'colored_name'])
                    ->make(true);
            }

            $paymentStatus = $this->paymentStatusRepository->getAll();
            return DataTables::of($paymentStatus)
                ->addColumn('colored_name', 'admin.pages.settings.payment-status.partials.colored_name')
                // ->addColumn('actions', 'admin.pages.settings.payment-status.partials.actions')
                ->addColumn('active', 'admin.pages.settings.payment-status.partials.active')
                ->rawColumns([/* 'actions', */'active', 'colored_name'])
                ->make(true);
        }
        return view('admin.pages.settings.payment-status.index');
    }

    /**
     * Store a newly created resource in storage.
     */
    // public function store(PaymentStatusRequest $request): RedirectResponse
    // {
    //     try {
    //         $this->paymentStatusRepository->create($request->validated());
    //         toastr()->success(__('Record successfully created.'));

    //     } catch (\Exception $e) {
    //         toastr()->error(__('Something went wrong.'));
    //     }
    //     return redirect()->back();
    // }

    /**
     * Update the specified resource in storage.
     */
    // public function update(PaymentStatusRequest $request, $status_id): RedirectResponse
    // {
    //     try {
    //         $this->paymentStatusRepository->update($status_id, $request->validated());
    //         toastr()->success(__('Record successfully updated.'));
    //     } catch (\Exception $e) {
    //         // dd($e);
    //         toastr()->error(__('Something went wrong.'));
    //     }
    //     return redirect()->back();
    // }

    /**
     * Remove the specified resource from storage.
     */
    // public function destroy($id): RedirectResponse
    // {
    //     try {
    //         $this->paymentStatusRepository->delete($id);
    //         toastr()->success(__('Record successfully deleted.'));
    //     } catch (\Exception $e) {
    //         // dd($e->getMessage());
    //         toastr()->error(__('Something went wrong.'));
    //     }
    //     return redirect()->back();
    // }

    // public function changeActive(Request $request)
    // {
    //     try {
    //         return $this->paymentStatusRepository->active($request->id, $request->value);
    //     } catch (\Exception $e) {
    //         return response()->json( array('type' => 'error', 'text' => __('Something went wrong.')) );
    //     }
    // }
}
