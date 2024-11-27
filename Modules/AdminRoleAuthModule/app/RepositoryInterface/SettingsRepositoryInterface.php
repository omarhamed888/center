<?php

namespace Modules\AdminRoleAuthModule\RepositoryInterface;

interface SettingsRepositoryInterface {

    public function getGeneralSettings();

    public function getSmtpSettings();

    public function updateGeneralSettings(array $request);
    
    public function updateSmtpSettings(array $request);

}
