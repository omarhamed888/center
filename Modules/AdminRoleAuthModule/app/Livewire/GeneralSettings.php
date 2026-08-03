<?php

namespace Modules\AdminRoleAuthModule\Livewire;

use App\Authorization\Exceptions\NestAuthorizationSessionRejected;
use App\Identity\IdentityConfiguration;
use App\Identity\IdentityMode;
use App\NestApi\NestAdminApiClient;
use App\NestApi\NestSettingValue;
use Illuminate\Contracts\View\View;
use Livewire\Attributes\On;
use Livewire\Component;
use Modules\AdminRoleAuthModule\RepositoryInterface\SettingsRepositoryInterface as GeneralInterface;

class GeneralSettings extends Component
{
    public $settings;
    public $languageCode = null;
    public $name = '';
    public $description = '';

    public function mount(GeneralInterface $generalInterface)
    {
        if ($this->nestSettingsEnabled()) {
            $this->settings = $this->loadNestSettings(app()->getLocale());
        } else {
            $this->settings = $generalInterface->getGeneralSettings();
        }
        if (empty($this->languageCode)) {
            $this->languageCode = app()->getLocale();
        }
    }

    public function resetData()
    {
        $this->reset(['name', 'description']);
    }

    #[On('getByLanguage')]
    public function getByLanguage($languageCode)
    {
        $this->resetData();
        $this->languageCode = $languageCode;
        if ($this->nestSettingsEnabled()) {
            $this->settings = $this->loadNestSettings($languageCode);
        }
    }

    public function render(): View
    {
        if ($this->nestSettingsEnabled()) {
            $this->name = (string) ($this->settings['site_name']->getProcessedValue($this->languageCode) ?? '');
            $this->description = (string) ($this->settings['site_description']->getProcessedValue($this->languageCode) ?? '');
        } else {
            $this->name = $this->settings['site_name']->getProcessedValue($this->languageCode);
            $this->description = $this->settings['site_description']->getProcessedValue($this->languageCode);
        }

        return view('adminroleauthmodule::livewire.general-settings');
    }

    protected function nestSettingsEnabled(): bool
    {
        return IdentityConfiguration::mode(config('identity.mode')) === IdentityMode::Nest
            && config('identity.nest.runtime_settings_enabled') === true;
    }

    /**
     * @return array<string, NestSettingValue>
     */
    protected function loadNestSettings(string $locale): array
    {
        try {
            $payload = app(NestAdminApiClient::class)->get(request(), 'settings/general', [
                'locale' => $locale,
            ]);
        } catch (NestAuthorizationSessionRejected) {
            abort(401, 'Unauthenticated.');
        }

        if (! is_array($payload) || ! isset($payload['site']) || ! is_array($payload['site'])) {
            abort(503);
        }

        $site = $payload['site'];

        return [
            'site_name' => new NestSettingValue($site['site_name'] ?? ''),
            'site_description' => new NestSettingValue($site['site_description'] ?? ''),
            'site_keywords' => new NestSettingValue($site['site_keywords'] ?? ''),
            'site_logo' => new NestSettingValue($site['site_logo'] ?? ''),
            'site_icon' => new NestSettingValue($site['site_icon'] ?? ''),
            'site_background_image' => new NestSettingValue($site['site_background_image'] ?? ''),
        ];
    }
}
