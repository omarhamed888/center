<?php
use Illuminate\Support\Facades\Route;

Route::get('/{home?}', 'DashboardController@index')->where('home', 'dashboard')->name('dashboard');

Route::namespace('Settings')->prefix('settings')->group(function () {
	
});
