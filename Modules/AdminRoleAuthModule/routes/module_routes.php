<?php
use Illuminate\Support\Facades\Route;
use Modules\AdminRoleAuthModule\Http\Controllers\AdminsController;
use Modules\AdminRoleAuthModule\Http\Controllers\RolesController;
use Modules\AdminRoleAuthModule\Http\Controllers\Settings\LanguagesController;
use Modules\AdminRoleAuthModule\Http\Controllers\Settings\GeneralSettingsController;
use Modules\AdminRoleAuthModule\Http\Controllers\Settings\SmtpSettingsController;
use Modules\AdminRoleAuthModule\Http\Controllers\Settings\FirebaseSettingsController;
use Modules\AdminRoleAuthModule\Http\Controllers\Settings\FileManagerController;

Route::prefix('users')->group(function () {
    //Admins
    Route::resource('admins', AdminsController::class);
    Route::post('changeActive', [AdminsController::class, 'changeActive'])->name('admin-active');
    Route::post('updateAccount', [AdminsController::class, 'updateAccount'])->name('update-account');
    Route::post('updatePassword', [AdminsController::class, 'updatePassword'])->name('update-password');

    //Roles
    Route::resource('roles', RolesController::class);

    Route::get('authorization/job-titles', [\App\Http\Controllers\Admin\AuthorizationAdminController::class, 'jobTitles'])
        ->name('authorization.job-titles');
    Route::get('authorization/roles', [\App\Http\Controllers\Admin\AuthorizationAdminController::class, 'roles'])
        ->name('authorization.roles');
    Route::get('authorization/principals', [\App\Http\Controllers\Admin\AuthorizationAdminController::class, 'principals'])
        ->name('authorization.principals');
    Route::get('authorization/audit', [\App\Http\Controllers\Admin\AuthorizationAdminController::class, 'audit'])
        ->name('authorization.audit');
});

//Settings
Route::prefix('settings')->group(function () {
    //General Settings
    Route::resource('general-settings', GeneralSettingsController::class)->only(['index', 'update']);
    //SMTP Settings
    Route::group(['middleware' => 'feature:smtp-feature'], function () {
        Route::resource('smtp-settings', SmtpSettingsController::class);
        Route::post('send-test-email', [SmtpSettingsController::class, 'sendTestEmail'])->name('sendTestEmail');
    });
    //Firebase Settings
    Route::group(['middleware' => 'feature:firebase-feature'], function () {
        Route::resource('firebase-settings', FirebaseSettingsController::class);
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