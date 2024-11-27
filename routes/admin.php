<?php
use Illuminate\Support\Facades\Route;
use Illuminate\Support\Facades\Session;

Route::group(['middleware' => ['auth:admin', 'password.confirm:admin.password.confirm,1', 'LocaleMiddleware']], function () {
	Route::get('/{home?}', 'DashboardController@index')->where('home', 'dashboard')->name('dashboard');
    Route::namespace('Settings')->prefix('settings')->group(function () {
		//Regions Branches Settings
	    Route::group(['middleware' => 'feature:regions-branches-feature'], function () {
	    	//Regions Settings
	        Route::resource('regions', 'RegionController')->except(['create', 'edit', 'show']);
	        Route::post('regions/changeActive', 'RegionController@changeActive')->name('region-active');
	        //Branches Settings
	        Route::resource('branches', 'BranchController')->except(['create', 'edit', 'show']);
	        Route::post('branches/changeActive', 'BranchController@changeActive')->name('branch-active');
	    });

		//Types Settings
	    Route::resource('types', 'TypeController')->except(['create', 'edit', 'show']);
		Route::post('types/changeActive', 'TypeController@changeActive')->name('type-active');
	});
});
