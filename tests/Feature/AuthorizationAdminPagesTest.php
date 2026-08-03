<?php

use App\Http\Controllers\Admin\AuthorizationAdminController;
use Illuminate\Http\Request;

it('hides nest authorization admin pages when the runtime flag is off', function () {
    config(['identity.mode' => 'legacy', 'identity.nest.runtime_authorization_enabled' => false]);
    $controller = new AuthorizationAdminController;
    expect(fn () => $controller->jobTitles(Request::create('/users/authorization/job-titles', 'GET')))
        ->toThrow(\Symfony\Component\HttpKernel\Exception\NotFoundHttpException::class);
});

it('hides nest authorization admin pages in nest mode when the rollback flag is disabled', function () {
    config(['identity.mode' => 'nest', 'identity.nest.runtime_authorization_enabled' => false]);
    $controller = new AuthorizationAdminController;
    expect(fn () => $controller->roles(Request::create('/users/authorization/roles', 'GET')))
        ->toThrow(\Symfony\Component\HttpKernel\Exception\NotFoundHttpException::class);
});
