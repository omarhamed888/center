<?php

use Modules\AdminRoleAuthModule\RepositoryInterface\LanguagesRepositoryInterface;

if (! function_exists('getDefaultLanguageCode')) {
    function getDefaultLanguageCode()
    {
        $languageRepository = app(LanguagesRepositoryInterface::class);
        $defaultLanguage = $languageRepository->getDefaultLanguage();
        if ($defaultLanguage) {
            return $defaultLanguage->code;
        }
        return session()->get('locale', 'ar');
    }
}

