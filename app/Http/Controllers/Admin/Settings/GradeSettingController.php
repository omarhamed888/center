<?php

namespace App\Http\Controllers\Admin\Settings;

use App\Authorization\Exceptions\NestAuthorizationSessionRejected;
use App\Http\Controllers\Controller;
use App\Http\Requests\Settings\GradeSettingsRequest;
use App\NestApi\NestAdminApiClient;
use App\NestApi\NestSettingsAdminBridge;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Routing\Controllers\HasMiddleware;
use Illuminate\Routing\Controllers\Middleware;
use Illuminate\Support\Facades\App;
use DataTables;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;

class GradeSettingController extends Controller implements HasMiddleware
{
    use NestSettingsAdminBridge;

    protected $gradeSettingsRepository;

    public static function middleware(): array
    {
        return [
            new Middleware('permission:View Grade Setting', only: ['index']),
            new Middleware('permission:Create Grade Setting', only: ['store']),
            new Middleware('permission:Edit Grade Setting', only: ['update', 'changeActive']),
            new Middleware('permission:Delete Grade Setting', only: ['destroy']),
        ];
    }

    public function __construct()
    {
        $this->gradeSettingsRepository = App::make('GradeSettingsCrudRepository');
    }

    public function index(Request $request)
    {
        if ($request->ajax()) {
            if ($this->nestSettingsEnabled()) {
                $statuses = $this->nestSettingsListRows(
                    $request,
                    'settings/grades',
                    ['id', 'name', 'active', 'color'],
                );

                return DataTables::of($statuses)
                    ->addColumn('colored_name', 'admin.pages.settings.grade-settings.partials.colored_name')
                    ->addColumn('actions', 'admin.pages.settings.grade-settings.partials.actions')
                    ->addColumn('active', 'admin.pages.settings.grade-settings.partials.active')
                    ->rawColumns(['actions', 'active', 'colored_name'])
                    ->make(true);
            }

            $statuses = $this->gradeSettingsRepository->getAll();

            return DataTables::of($statuses)
                ->addColumn('colored_name', 'admin.pages.settings.grade-settings.partials.colored_name')
                ->addColumn('actions', 'admin.pages.settings.grade-settings.partials.actions')
                ->addColumn('active', 'admin.pages.settings.grade-settings.partials.active')
                ->rawColumns(['actions', 'active', 'colored_name'])
                ->make(true);
        }

        return view('admin.pages.settings.grade-settings.index');
    }

    public function store(GradeSettingsRequest $request): RedirectResponse
    {
        try {
            $validated = $request->validated();
            if ($this->nestSettingsEnabled()) {
                app(NestAdminApiClient::class)->post($request, 'settings/grades', [
                    'name' => $validated['name'],
                    'color' => $validated['color'],
                ]);
            } else {
                $this->gradeSettingsRepository->create($validated);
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

    public function update(GradeSettingsRequest $request, $grade_settings): RedirectResponse
    {
        try {
            $validated = $request->validated();
            if ($this->nestSettingsEnabled()) {
                app(NestAdminApiClient::class)->put($request, 'settings/grades/'.$grade_settings, [
                    'locale' => $validated['locale'],
                    'name' => $validated['name'],
                    'color' => $validated['color'],
                ]);
            } else {
                $this->gradeSettingsRepository->update($grade_settings, $validated);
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

    public function destroy(Request $request, $id): RedirectResponse
    {
        try {
            if ($this->nestSettingsEnabled()) {
                app(NestAdminApiClient::class)->delete($request, 'settings/grades/'.$id);
            } else {
                $this->gradeSettingsRepository->delete($id);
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
                $payload = app(NestAdminApiClient::class)->post($request, 'settings/grades/change-active', [
                    'id' => (string) $request->id,
                    'value' => (string) $request->value,
                ], [200]);

                return response()->json($payload);
            }

            return $this->gradeSettingsRepository->active($request->id, $request->value);
        } catch (NestAuthorizationSessionRejected) {
            abort(401, 'Unauthenticated.');
        } catch (HttpExceptionInterface $e) {
            throw $e;
        } catch (\Exception $e) {
            return response()->json(['type' => 'error', 'text' => __('Something went wrong.')]);
        }
    }
}
