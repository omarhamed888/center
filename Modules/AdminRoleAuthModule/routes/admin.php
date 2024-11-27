<?php
use Illuminate\Support\Facades\Route;
use Modules\AdminRoleAuthModule\Http\Controllers\AdminsController;
use Modules\AdminRoleAuthModule\Http\Controllers\RolesController;
use Modules\AdminRoleAuthModule\Http\Controllers\Settings\LanguagesController;
use Modules\AdminRoleAuthModule\Http\Controllers\Settings\GeneralSettingsController;
use Modules\AdminRoleAuthModule\Http\Controllers\Settings\SmtpSettingsController;
use Modules\AdminRoleAuthModule\Http\Controllers\Settings\FileManagerController;

Route::get('locale/{locale}', [LanguagesController::class, 'switchLang'])->name('language-switch');

Route::group(['middleware' => ['auth:admin', 'password.confirm:admin.password.confirm,1', 'LocaleMiddleware']], function () {
    Route::prefix('users')->group(function () {
        //Admins
        Route::resource('admins', AdminsController::class);
        Route::post('changeActive', [AdminsController::class, 'changeActive'])->name('admin-active');
        Route::post('updateAccount', [AdminsController::class, 'updateAccount'])->name('update-account');
        Route::post('updatePassword', [AdminsController::class, 'updatePassword'])->name('update-password');
    });

    //Roles
    Route::resource('roles', RolesController::class);

    //Settings
    Route::prefix('settings')->group(function () {
        //General Settings
        Route::resource('general-settings', GeneralSettingsController::class)->only(['index', 'update']);
        //SMTP Settings
        Route::group(['middleware' => 'feature:smtp-feature'], function () {
            Route::resource('smtp-settings', SmtpSettingsController::class);
            Route::post('send-test-email', [SmtpSettingsController::class, 'sendTestEmail'])->name('sendTestEmail');
        });
        //Language Settings
        Route::group(['middleware' => 'feature:languages-feature'], function () {
            Route::resource('languages', LanguagesController::class)->except(['create', 'edit', 'show']);
            Route::post('languages/changeActive', [LanguagesController::class, 'changeActive'])->name('language-active');
            Route::post('languages/changeRtl', [LanguagesController::class, 'changeRtl'])->name('language-rtl');
        });
        //File Manager
        Route::resource('file-manager', FileManagerController::class)->middleware('feature:file-manager-feature');
    });
});

require __DIR__ . '/admin_auth.php';
