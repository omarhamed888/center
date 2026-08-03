<?php

namespace App\Http\Controllers\Admin\Settings;

use App\Authorization\Exceptions\NestAuthorizationSessionRejected;
use App\Http\Requests\Settings\AcademicYearRequest;
use App\Http\Controllers\Controller;
use App\NestApi\NestAdminApiClient;
use App\NestApi\NestSettingsAdminBridge;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Routing\Controllers\HasMiddleware;
use Illuminate\Routing\Controllers\Middleware;
use Illuminate\Support\Facades\App;
use DataTables;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;

class AcademicYearController extends Controller implements HasMiddleware
{
    use NestSettingsAdminBridge;

    protected $academicYearRepository;

    public static function middleware(): array
    {
        return [
            new Middleware('permission:View Academic Years', only: ['index']),
            new Middleware('permission:Create Academic Years', only: ['store']),
            new Middleware('permission:Edit Academic Years', only: ['update', 'changeActive']),
            new Middleware('permission:Delete Academic Years', only: ['destroy']),
        ];
    }

    public function __construct()
    {
        $this->academicYearRepository = App::make('AcademicYearCrudRepository');
    }

    public function index(Request $request)
    {
        if ($request->ajax()) {
            if ($this->nestSettingsEnabled()) {
                $academic_years = $this->nestSettingsListRows(
                    $request,
                    'settings/academic-years',
                    ['id', 'name', 'active', 'start_date', 'end_date'],
                );

                return DataTables::of($academic_years)
                    ->addColumn('actions', 'admin.pages.settings.academic-years.partials.actions')
                    ->rawColumns(['actions'])
                    ->make(true);
            }

            $academic_years = $this->academicYearRepository->getAll();

            return DataTables::of($academic_years)
                ->addColumn('actions', 'admin.pages.settings.academic-years.partials.actions')
                ->rawColumns(['actions'])
                ->make(true);
        }

        return view('admin.pages.settings.academic-years.index');
    }

    public function store(AcademicYearRequest $request): RedirectResponse
    {
        try {
            $validated = $request->validated();
            if ($this->nestSettingsEnabled()) {
                app(NestAdminApiClient::class)->post($request, 'settings/academic-years', [
                    'name' => $validated['name'],
                    'start_date' => $validated['start_date'],
                    'end_date' => $validated['end_date'],
                ]);
            } else {
                $this->academicYearRepository->create($validated);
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

    public function update(AcademicYearRequest $request, $academic_year): RedirectResponse
    {
        try {
            $validated = $request->validated();
            if ($this->nestSettingsEnabled()) {
                app(NestAdminApiClient::class)->put($request, 'settings/academic-years/'.$academic_year, [
                    'locale' => $validated['locale'],
                    'name' => $validated['name'],
                    'start_date' => $validated['start_date'],
                    'end_date' => $validated['end_date'],
                ]);
            } else {
                $this->academicYearRepository->update($academic_year, $validated);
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
                app(NestAdminApiClient::class)->delete($request, 'settings/academic-years/'.$id);
            } else {
                $this->academicYearRepository->delete($id);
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
                $payload = app(NestAdminApiClient::class)->post($request, 'settings/academic-years/change-active', [
                    'id' => (string) $request->id,
                    'value' => (string) $request->value,
                ], [200]);

                return response()->json($payload);
            }

            return $this->academicYearRepository->active($request->id, $request->value);
        } catch (NestAuthorizationSessionRejected) {
            abort(401, 'Unauthenticated.');
        } catch (HttpExceptionInterface $e) {
            throw $e;
        } catch (\Exception $e) {
            return response()->json(['type' => 'error', 'text' => __('Something went wrong.')]);
        }
    }
}
