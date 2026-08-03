<?php

namespace App\Http\Controllers\Admin\Settings;

use App\Authorization\Exceptions\NestAuthorizationSessionRejected;
use Illuminate\Routing\Controllers\HasMiddleware;
use Illuminate\Routing\Controllers\Middleware;
use App\Http\Requests\Settings\DailyStudyRequest;
use App\Http\Controllers\Controller;
use App\NestApi\NestAdminApiClient;
use App\NestApi\NestSettingsAdminBridge;
use Illuminate\Http\Request;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\App;
use DataTables;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;

class DailyStudyController extends Controller implements HasMiddleware
{
    use NestSettingsAdminBridge;

    protected $dailyStudysRepository;

    public static function middleware(): array
    {
        return [
            new Middleware('permission:View Daily Studys', only: ['index']),
            new Middleware('permission:Create Daily Studys', only: ['store']),
            new Middleware('permission:Edit Daily Studys', only: ['update', 'changeActive']),
            new Middleware('permission:Delete Daily Studys', only: ['destroy']),
        ];
    }

    public function __construct()
    {
        $this->dailyStudysRepository = App::make('DailyStudysCrudRepository');
    }

    /**
     * Display a listing of the resource.
     */
    public function index(Request $request)
    {
        if( $request->ajax() ) {
            if ($this->nestSettingsEnabled()) {
                $studentBehavior = $this->nestSettingsListRows(
                    $request,
                    'settings/daily-studies',
                    ['id', 'name', 'active', 'color'],
                );

                return DataTables::of($studentBehavior)
                    ->addColumn('colored_name', 'admin.pages.settings.daily-studies.partials.colored_name')
                    ->addColumn('actions', 'admin.pages.settings.daily-studies.partials.actions')
                    ->addColumn('active', 'admin.pages.settings.daily-studies.partials.active')
                    ->rawColumns(['actions', 'active', 'colored_name'])
                    ->make(true);
            }

            $studentBehavior = $this->dailyStudysRepository->getAll();
            return DataTables::of($studentBehavior)
                ->addColumn('colored_name', 'admin.pages.settings.daily-studies.partials.colored_name')
                ->addColumn('actions', 'admin.pages.settings.daily-studies.partials.actions')
                ->addColumn('active', 'admin.pages.settings.daily-studies.partials.active')
                ->rawColumns(['actions', 'active', 'colored_name'])
                ->make(true);
        }
        return view('admin.pages.settings.daily-studies.index');
    }

    /**
     * Store a newly created resource in storage.
     */
    public function store(DailyStudyRequest $request): RedirectResponse
    {
        try {
            $validated = $request->validated();
            if ($this->nestSettingsEnabled()) {
                app(NestAdminApiClient::class)->post($request, 'settings/daily-studies', [
                    'name' => $validated['name'],
                    'color' => $validated['color'],
                ]);
            } else {
                $this->dailyStudysRepository->create($validated);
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
    public function update(DailyStudyRequest $request, $daily_study): RedirectResponse
    {
        try {
            $validated = $request->validated();
            if ($this->nestSettingsEnabled()) {
                app(NestAdminApiClient::class)->put($request, 'settings/daily-studies/'.$daily_study, [
                    'locale' => $validated['locale'],
                    'name' => $validated['name'],
                    'color' => $validated['color'],
                ]);
            } else {
                $this->dailyStudysRepository->update($daily_study, $validated);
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
                app(NestAdminApiClient::class)->delete($request, 'settings/daily-studies/'.$id);
            } else {
                $this->dailyStudysRepository->delete($id);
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
                $payload = app(NestAdminApiClient::class)->post($request, 'settings/daily-studies/change-active', [
                    'id' => (string) $request->id,
                    'value' => (string) $request->value,
                ], [200]);

                return response()->json($payload);
            }

            return $this->dailyStudysRepository->active($request->id, $request->value);
        } catch (NestAuthorizationSessionRejected) {
            abort(401, 'Unauthenticated.');
        } catch (HttpExceptionInterface $e) {
            throw $e;
        } catch (\Exception $e) {
            return response()->json( array('type' => 'error', 'text' => __('Something went wrong.')) );
        }
    }
}
