<?php
use Illuminate\Support\Facades\Route;

Route::group(['middleware' => ['auth:student', 'password.confirm:student.password.confirm,1', 'LocaleMiddleware']], function () {
    
    require __DIR__ . '/public_routes.php';
    require __DIR__ . '/../Modules/AdminRoleAuthModule/routes/module_routes.php';
});
