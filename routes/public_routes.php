<?php
use Illuminate\Support\Facades\Route;
use App\Http\Controllers\Admin\DashboardController;
use App\Http\Controllers\Admin\TeacherController;
use App\Http\Controllers\Admin\StudentController;
use App\Http\Controllers\Admin\Settings\DepartmentController;

Route::get('/{home?}', [DashboardController::class, 'index'])->where('home', 'dashboard')->name('dashboard');

Route::prefix('settings')->group(function () {
	// Depaetments Settings
	Route::resource('departments', DepartmentController::class)->except(['create', 'edit', 'show']);
	Route::post('departments/changeActive', [DepartmentController::class, 'changeActive'])->name('department-active');
});

Route::prefix('users')->group(function () {
	//Teacher
	Route::resource('teachers', TeacherController::class);
	Route::post('teachers/changeActive', [TeacherController::class, 'changeActive'])->name('teacher-active');
    Route::post('teachers/updateAccount', [TeacherController::class, 'updateAccount'])->name('teacher-update-account');
    Route::post('teachers/updatePassword', [TeacherController::class, 'updatePassword'])->name('teacher-update-password');

    //Student
    Route::resource('students', StudentController::class);
	Route::post('students/changeActive', [StudentController::class, 'changeActive'])->name('student-active');
    Route::post('students/updateAccount', [StudentController::class, 'updateAccount'])->name('student-update-account');
    Route::post('students/updatePassword', [StudentController::class, 'updatePassword'])->name('student-update-password');
});
