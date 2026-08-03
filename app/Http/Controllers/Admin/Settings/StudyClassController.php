<?php

namespace App\Http\Controllers\Admin\Settings;

use App\Authorization\Exceptions\NestAuthorizationSessionRejected;
use App\Http\Controllers\Controller;
use App\Http\Requests\Settings\StudyClassRequest;
use App\NestApi\NestAdminApiClient;
use App\NestApi\NestSettingsAdminBridge;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Routing\Controllers\HasMiddleware;
use Illuminate\Routing\Controllers\Middleware;
use Illuminate\Support\Facades\App;
use DataTables;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;

class StudyClassController extends Controller implements HasMiddleware
{
    use NestSettingsAdminBridge;

    protected $studyClassRepository;

    public static function middleware(): array
    {
        return [
            new Middleware('permission:View Study Classes', only: ['index']),
            new Middleware('permission:Create Study Classes', only: ['store']),
            new Middleware('permission:Edit Study Classes', only: ['update', 'changeActive']),
            new Middleware('permission:Delete Study Classes', only: ['destroy']),
        ];
    }

    public function __construct()
    {
        $this->studyClassRepository = App::make('StudyClassCrudRepository');
    }

    public function index(Request $request)
    {
        if ($request->ajax()) {
            if ($this->nestSettingsEnabled()) {
                $study_classes = $this->nestSettingsListRows($request, 'settings/study-classes');

                return DataTables::of($study_classes)
                    ->addColumn('actions', 'admin.pages.settings.study-classes.partials.actions')
                    ->addColumn('active', 'admin.pages.settings.study-classes.partials.active')
                    ->rawColumns(['actions', 'active'])
                    ->make(true);
            }

            $study_classes = $this->studyClassRepository->getAll();

            return DataTables::of($study_classes)
                ->addColumn('actions', 'admin.pages.settings.study-classes.partials.actions')
                ->addColumn('active', 'admin.pages.settings.study-classes.partials.active')
                ->rawColumns(['actions', 'active'])
                ->make(true);
        }

        return view('admin.pages.settings.study-classes.index');
    }

    public function store(StudyClassRequest $request): RedirectResponse
    {
        try {
            $validated = $request->validated();
            if ($this->nestSettingsEnabled()) {
                app(NestAdminApiClient::class)->post($request, 'settings/study-classes', [
                    'name' => $validated['name'],
                ]);
            } else {
                $this->studyClassRepository->create($validated);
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

    public function update(StudyClassRequest $request, $study_class): RedirectResponse
    {
        try {
            $validated = $request->validated();
            if ($this->nestSettingsEnabled()) {
                app(NestAdminApiClient::class)->put($request, 'settings/study-classes/'.$study_class, [
                    'locale' => $validated['locale'],
                    'name' => $validated['name'],
                ]);
            } else {
                $this->studyClassRepository->update($study_class, $validated);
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
                app(NestAdminApiClient::class)->delete($request, 'settings/study-classes/'.$id);
            } else {
                $this->studyClassRepository->delete($id);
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
                $payload = app(NestAdminApiClient::class)->post($request, 'settings/study-classes/change-active', [
                    'id' => (string) $request->id,
                    'value' => (string) $request->value,
                ], [200]);

                return response()->json($payload);
            }

            return $this->studyClassRepository->active($request->id, $request->value);
        } catch (NestAuthorizationSessionRejected) {
            abort(401, 'Unauthenticated.');
        } catch (HttpExceptionInterface $e) {
            throw $e;
        } catch (\Exception $e) {
            return response()->json(['type' => 'error', 'text' => __('Something went wrong.')]);
        }
    }
}
