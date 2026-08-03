<?php

namespace App\Http\Controllers\Admin\Settings;

use App\Authorization\Exceptions\NestAuthorizationSessionRejected;
use Illuminate\Routing\Controllers\HasMiddleware;
use Illuminate\Routing\Controllers\Middleware;
use App\Http\Requests\Settings\HomeworkStatusRequest;
use App\Http\Controllers\Controller;
use App\NestApi\NestAdminApiClient;
use App\NestApi\NestSettingsAdminBridge;
use Illuminate\Http\Request;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\App;
use DataTables;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;

class HomeworkStatusController extends Controller implements HasMiddleware
{
    use NestSettingsAdminBridge;

    protected $homeworkStatusRepository;

    public static function middleware(): array
    {
        return [
            new Middleware('permission:View Homework Status', only: ['index']),
            new Middleware('permission:Create Homework Status', only: ['store']),
            new Middleware('permission:Edit Homework Status', only: ['update', 'changeActive']),
            new Middleware('permission:Delete Homework Status', only: ['destroy']),
        ];
    }

    public function __construct()
    {
        $this->homeworkStatusRepository = App::make('HomeworkStatusCrudRepository');
    }

    /**
     * Display a listing of the resource.
     */
    public function index(Request $request)
    {
        if( $request->ajax() ) {
            if ($this->nestSettingsEnabled()) {
                $statuses = $this->nestSettingsListRows(
                    $request,
                    'settings/homework-statuses',
                    ['id', 'name', 'active', 'color'],
                );

                return DataTables::of($statuses)
                    ->addColumn('colored_name', 'admin.pages.settings.homework-status.partials.colored_name')
                    ->addColumn('actions', 'admin.pages.settings.homework-status.partials.actions')
                    ->addColumn('active', 'admin.pages.settings.homework-status.partials.active')
                    ->rawColumns(['actions', 'active', 'colored_name'])
                    ->make(true);
            }

            $statuses = $this->homeworkStatusRepository->getAll();
            return DataTables::of($statuses)
                ->addColumn('colored_name', 'admin.pages.settings.homework-status.partials.colored_name')
                ->addColumn('actions', 'admin.pages.settings.homework-status.partials.actions')
                ->addColumn('active', 'admin.pages.settings.homework-status.partials.active')
                ->rawColumns(['actions', 'active', 'colored_name'])
                ->make(true);
        }
        return view('admin.pages.settings.homework-status.index');
    }

    /**
     * Store a newly created resource in storage.
     */
    public function store(HomeworkStatusRequest $request): RedirectResponse
    {
        try {
            $validated = $request->validated();
            if ($this->nestSettingsEnabled()) {
                app(NestAdminApiClient::class)->post($request, 'settings/homework-statuses', [
                    'name' => $validated['name'],
                    'color' => $validated['color'],
                ]);
            } else {
                $this->homeworkStatusRepository->create($validated);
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
    public function update(HomeworkStatusRequest $request, $homework_status): RedirectResponse
    {
        try {
            $validated = $request->validated();
            if ($this->nestSettingsEnabled()) {
                app(NestAdminApiClient::class)->put($request, 'settings/homework-statuses/'.$homework_status, [
                    'locale' => $validated['locale'],
                    'name' => $validated['name'],
                    'color' => $validated['color'],
                ]);
            } else {
                $this->homeworkStatusRepository->update($homework_status, $validated);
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
                app(NestAdminApiClient::class)->delete($request, 'settings/homework-statuses/'.$id);
            } else {
                $this->homeworkStatusRepository->delete($id);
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
                $payload = app(NestAdminApiClient::class)->post($request, 'settings/homework-statuses/change-active', [
                    'id' => (string) $request->id,
                    'value' => (string) $request->value,
                ], [200]);

                return response()->json($payload);
            }

            return $this->homeworkStatusRepository->active($request->id, $request->value);
        } catch (NestAuthorizationSessionRejected) {
            abort(401, 'Unauthenticated.');
        } catch (HttpExceptionInterface $e) {
            throw $e;
        } catch (\Exception $e) {
            return response()->json( array('type' => 'error', 'text' => __('Something went wrong.')) );
        }
    }
}
