<?php

namespace Modules\AdminRoleAuthModule\Http\Controllers\Settings;

use App\Authorization\Exceptions\NestAuthorizationSessionRejected;
use App\Http\Controllers\Controller;
use App\NestApi\NestAdminApiClient;
use App\NestApi\NestSettingsAdminBridge;
use DataTables;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Routing\Controllers\HasMiddleware;
use Illuminate\Routing\Controllers\Middleware;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Session;
use Modules\AdminRoleAuthModule\Http\Requests\LanguageRequest;
use Modules\AdminRoleAuthModule\RepositoryInterface\LanguagesRepositoryInterface;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;

class LanguagesController extends Controller implements HasMiddleware
{
    use NestSettingsAdminBridge;

    protected $languageRepository;

    public static function middleware(): array
    {
        return [
            new Middleware('permission:View Languages', only: ['index']),
            new Middleware('permission:Create Languages', only: ['store']),
            new Middleware('permission:Edit Languages', only: ['update', 'changeRTL', 'changeActive']),
            new Middleware('permission:Delete Languages', only: ['destroy']),
        ];
    }

    public function __construct(LanguagesRepositoryInterface $languageRepository)
    {
        $this->languageRepository = $languageRepository;
    }

    public function index(Request $request)
    {
        if ($request->ajax()) {
            if ($this->nestSettingsEnabled()) {
                $languages = $this->nestSettingsListRows(
                    $request,
                    'settings/languages',
                    ['id', 'name', 'active', 'rtl', 'code'],
                );

                return DataTables::of($languages)
                    ->addColumn('actions', 'adminroleauthmodule::settings.languages.partials.actions')
                    ->addColumn('active', 'adminroleauthmodule::settings.languages.partials.active')
                    ->addColumn('rtl', 'adminroleauthmodule::settings.languages.partials.rtl')
                    ->addColumn('image', 'adminroleauthmodule::settings.languages.partials.image')
                    ->rawColumns(['actions', 'active', 'rtl', 'image'])
                    ->make(true);
            }

            $languages = $this->languageRepository->getAll();

            return DataTables::of($languages)
                ->addColumn('actions', 'adminroleauthmodule::settings.languages.partials.actions')
                ->addColumn('active', 'adminroleauthmodule::settings.languages.partials.active')
                ->addColumn('rtl', 'adminroleauthmodule::settings.languages.partials.rtl')
                ->addColumn('image', 'adminroleauthmodule::settings.languages.partials.image')
                ->rawColumns(['actions', 'active', 'rtl', 'image'])
                ->make(true);
        }

        return view('adminroleauthmodule::settings.languages.index');
    }

    public function store(LanguageRequest $request): RedirectResponse
    {
        try {
            $validated = $request->validated();
            if ($this->nestSettingsEnabled()) {
                // Binary image upload deferred — Nest accepts optional path-string only.
                app(NestAdminApiClient::class)->post($request, 'settings/languages', [
                    'code' => $validated['code'],
                    'name' => $validated['name'],
                    'default' => (bool) $validated['default'],
                    'rtl' => (bool) $validated['rtl'],
                ]);
                Cache::forget('languages');
            } else {
                $this->languageRepository->create($validated);
                Cache::forget('languages');
            }
            toastr()->success(__('Record successfully created.'));
        } catch (NestAuthorizationSessionRejected) {
            abort(401, 'Unauthenticated.');
        } catch (HttpExceptionInterface $e) {
            throw $e;
        } catch (\Exception $e) {
            toastr()->error(__('Something went wrong.'));
        }

        return redirect()->route('admin.languages.index');
    }

    public function update(LanguageRequest $request, $language): RedirectResponse
    {
        try {
            $validated = $request->validated();
            if ($this->nestSettingsEnabled()) {
                app(NestAdminApiClient::class)->put($request, 'settings/languages/'.$language, [
                    'locale' => $validated['locale'],
                    'name' => $validated['name'],
                    'default' => (bool) $validated['default'],
                    'rtl' => (bool) $validated['rtl'],
                ]);
                Cache::forget('languages');
                toastr()->success(__('Record successfully updated.'));
            } else {
                $record = $this->languageRepository->update($language, $validated);
                if ($record) {
                    Cache::forget('languages');
                    toastr()->success(__('Record successfully updated.'));
                } else {
                    toastr()->error(__('Please choose another default language before changing this one.'));
                }
            }
        } catch (NestAuthorizationSessionRejected) {
            abort(401, 'Unauthenticated.');
        } catch (HttpExceptionInterface $e) {
            throw $e;
        } catch (\Exception $e) {
            toastr()->error(__('Something went wrong.'));
        }

        return redirect()->back();
    }

    public function destroy(Request $request, $id)
    {
        try {
            if ($this->nestSettingsEnabled()) {
                app(NestAdminApiClient::class)->delete($request, 'settings/languages/'.$id);
                Cache::forget('languages');
                toastr()->success(__('Record successfully deleted.'));
            } else {
                $return = $this->languageRepository->delete($id);
                if (! $return) {
                    toastr()->error(__('You cannot delete the default or the current language.'));
                } else {
                    Cache::forget('languages');
                    toastr()->success(__('Record successfully deleted.'));
                }
            }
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
                $payload = app(NestAdminApiClient::class)->post($request, 'settings/languages/change-active', [
                    'id' => (string) $request->id,
                    'value' => (string) $request->value,
                ], [200]);

                return response()->json($payload);
            }

            return $this->languageRepository->active($request->id, $request->value);
        } catch (NestAuthorizationSessionRejected) {
            abort(401, 'Unauthenticated.');
        } catch (HttpExceptionInterface $e) {
            throw $e;
        } catch (\Exception $e) {
            return response()->json(['type' => 'error', 'text' => __('Something went wrong.')]);
        }
    }

    public function changeRtl(Request $request)
    {
        try {
            if ($this->nestSettingsEnabled()) {
                $payload = app(NestAdminApiClient::class)->post($request, 'settings/languages/change-rtl', [
                    'id' => (string) $request->id,
                    'value' => (string) $request->value,
                ], [200]);

                return response()->json($payload);
            }

            return $this->languageRepository->changeRtl($request->id, $request->value);
        } catch (NestAuthorizationSessionRejected) {
            abort(401, 'Unauthenticated.');
        } catch (HttpExceptionInterface $e) {
            throw $e;
        } catch (\Exception $e) {
            return response()->json(['type' => 'error', 'text' => __('Something went wrong.')]);
        }
    }

    public function switchLang($lang)
    {
        Cache::forget('languages');
        $activeLanguages = $this->languageRepository->getActiveLanguages();
        $codes = $activeLanguages->pluck('code')->toArray();
        $currentLanguage = $activeLanguages->where('code', $lang)->first();
        if (in_array($lang, $codes)) {
            Session::put('locale', $lang);
        }
        session()->put('rtl', $currentLanguage->rtl ?? 1);

        return redirect()->back();
    }
}
