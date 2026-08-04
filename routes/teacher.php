<?php
use Illuminate\Support\Facades\Route;
use Modules\AdminRoleAuthModule\Http\Controllers\Auth\ConfirmablePasswordController;
use Modules\AdminRoleAuthModule\Http\Controllers\Auth\AuthenticatedSessionController;

Route::group(['middleware' => ['auth:teacher', 'identity.password.confirm:teacher.password.confirm,1', 'LocaleMiddleware']], function () {

    require __DIR__ . '/../Modules/AdminRoleAuthModule/routes/module_routes.php';
    require __DIR__ . '/public_routes.php';
    
});

Route::middleware('auth:teacher')->group(function () {
    Route::get('confirm-password', [ConfirmablePasswordController::class, 'show'])->name('password.confirm');
    Route::post('confirm-password', [ConfirmablePasswordController::class, 'store'])->name('password.confirm.store');
});

Route::post('logout', [AuthenticatedSessionController::class, 'destroy'])->name('logout');
