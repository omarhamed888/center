<?php

use Illuminate\Support\Facades\Route;

test('all named routes are unique for production route caching', function () {
    $namedRoutes = collect(Route::getRoutes()->getRoutes())
        ->map(fn ($route) => $route->getName())
        ->filter();

    $duplicates = $namedRoutes
        ->countBy()
        ->filter(fn (int $count) => $count > 1)
        ->keys()
        ->values()
        ->all();

    expect($duplicates)->toBe([]);
});

test('composite group schedule routes retain their public names', function () {
    $routes = Route::getRoutes();

    expect($routes->getByName('admin.group-schedules.edit')?->uri())
        ->toBe('admin/student-affairs/group-schedules/{group_id}/{subject_id}/edit')
        ->and($routes->getByName('admin.group-schedules.update')?->uri())
        ->toBe('admin/student-affairs/group-schedules/{group_id}/{subject_id}/update')
        ->and($routes->getByName('admin.group-schedules.destroy')?->uri())
        ->toBe('admin/student-affairs/group-schedules/{group_id}/{subject_id}')
        ->and($routes->getByName('admin.academic-years-active')?->uri())
        ->toBe('admin/settings/academic-years/changeActive');
});
