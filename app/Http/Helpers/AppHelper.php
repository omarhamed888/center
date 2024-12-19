<?php

use Modules\AdminRoleAuthModule\RepositoryInterface\LanguagesRepositoryInterface;
use App\Models\AcademicYear;
use Carbon\Carbon;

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

if (! function_exists('getCurrentAcademicYear')) {
    function getCurrentAcademicYear()
    {
        $today = Carbon::now();

        $currentAcademicYear = AcademicYear::where('start_date', '<=', $today)
            ->where('end_date', '>=', $today)
            ->first();

        if (!$currentAcademicYear) 
            return null;

        return $currentAcademicYear->id;
    }
}
