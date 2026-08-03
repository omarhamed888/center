<?php

namespace Modules\AdminRoleAuthModule\Http\Controllers\Settings;

use App\Authorization\Exceptions\NestAuthorizationSessionRejected;
use App\Http\Controllers\Controller;
use App\NestApi\NestAdminApiClient;
use App\NestApi\NestSettingValue;
use App\NestApi\NestSettingsAdminBridge;
use Illuminate\Contracts\View\View;
use Illuminate\Http\RedirectResponse;
use Illuminate\Routing\Controllers\HasMiddleware;
use Illuminate\Routing\Controllers\Middleware;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Modules\AdminRoleAuthModule\Http\Requests\GeneralSettingsRequest;
use Modules\AdminRoleAuthModule\RepositoryInterface\SettingsRepositoryInterface as GeneralInterface;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;

class GeneralSettingsController extends Controller implements HasMiddleware
{
    use NestSettingsAdminBridge;

    protected $generalRepository;

    public static function middleware(): array
    {
        return [
            new Middleware('permission:View Site Settings', only: ['index']),
            new Middleware('permission:Edit Site Settings', only: ['update']),
        ];
    }

    public function __construct(GeneralInterface $generalRepository)
    {
        $this->generalRepository = $generalRepository;
    }

    public function index(): View
    {
        if ($this->nestSettingsEnabled()) {
            $settings = $this->nestGeneralSettingsBag(request());

            return view('adminroleauthmodule::settings.general-settings.index', compact('settings'));
        }

        $settings = $this->generalRepository->getGeneralSettings();

        return view('adminroleauthmodule::settings.general-settings.index', compact('settings'));
    }

    public function update(GeneralSettingsRequest $request): RedirectResponse
    {
        try {
            $validated = $request->validated();
            if ($this->nestSettingsEnabled()) {
                // Binary image upload deferred — Nest accepts path-strings only.
                app(NestAdminApiClient::class)->put($request, 'settings/general', [
                    'locale' => $validated['locale'],
                    'site_name' => $validated['site_name'],
                    'site_description' => $validated['site_description'],
                    'site_keywords' => $validated['site_keywords'],
                ]);
                Cache::forget('settings');
            } else {
                DB::beginTransaction();
                $this->generalRepository->updateGeneralSettings($validated);
                DB::commit();
                Cache::forget('settings');
            }
            toastr()->success(__('Record successfully updated.'));
        } catch (NestAuthorizationSessionRejected) {
            abort(401, 'Unauthenticated.');
        } catch (HttpExceptionInterface $e) {
            throw $e;
        } catch (\Exception $e) {
            if (! $this->nestSettingsEnabled()) {
                DB::rollBack();
            }
            toastr()->error(__('Something went wrong.'));
        }

        return redirect()->back();
    }

    /**
     * @return array<string, NestSettingValue>
     */
    protected function nestGeneralSettingsBag($request): array
    {
        try {
            $payload = app(NestAdminApiClient::class)->get($request, 'settings/general', [
                'locale' => app()->getLocale(),
            ]);
        } catch (NestAuthorizationSessionRejected) {
            abort(401, 'Unauthenticated.');
        }

        if (! is_array($payload) || ! isset($payload['site']) || ! is_array($payload['site'])) {
            abort(503);
        }

        $site = $payload['site'];
        $keys = [
            'site_name',
            'site_description',
            'site_keywords',
            'site_logo',
            'site_icon',
            'site_background_image',
        ];
        $settings = [];
        foreach ($keys as $key) {
            $settings[$key] = new NestSettingValue($site[$key] ?? '');
        }

        return $settings;
    }
}
