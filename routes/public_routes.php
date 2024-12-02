<?php
use Illuminate\Support\Facades\Route;
use App\Http\Controllers\Admin\DashboardController;

Route::get('/{home?}', [DashboardController::class, 'index'])->where('home', 'dashboard')->name('dashboard');

Route::namespace('Settings')->prefix('settings')->group(function () {
	// Depaetments Settings
	Route::resource('departments', 'DepartmentController')->except(['create', 'edit', 'show']);
	Route::post('departments/changeActive', 'DepartmentController@changeActive')->name('department-active');
});
