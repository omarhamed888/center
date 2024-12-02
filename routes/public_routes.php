<?php
use Illuminate\Support\Facades\Route;
use App\Http\Controllers\Admin\DashboardController;

Route::get('/{home?}', [DashboardController::class, 'index'])->where('home', 'dashboard')->name('dashboard');

Route::namespace('Settings')->prefix('settings')->group(function () {
	// Depaetments Settings
	Route::resource('departments', 'DepartmentController')->except(['create', 'edit', 'show']);
	Route::post('departments/changeActive', 'DepartmentController@changeActive')->name('department-active');
});

Route::prefix('users')->group(function () {
	//Teacher
	Route::resource('teachers', 'TeacherController');
	Route::post('teachers/changeActive', 'TeacherController@changeActive')->name('teacher-active');
    Route::post('teachers/updateAccount', 'TeacherController@updateAccount')->name('teacher-update-account');
    Route::post('teachers/updatePassword', 'TeacherController@updatePassword')->name('teacher-update-password');
});
