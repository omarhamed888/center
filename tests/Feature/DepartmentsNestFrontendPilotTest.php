<?php

use App\Http\Controllers\Admin\Settings\DepartmentController;
use App\Identity\NestTokenStore;
use App\NestApi\NestAdminApiClient;
use Illuminate\Contracts\Encryption\Encrypter;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Http;

const DEPARTMENTS_NEST_BASE_URL = 'http://127.0.0.1:3001/api/v1';
const DEPARTMENTS_NEST_TOKEN = 'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA';

function departmentsAjaxRequest(): Request
{
    $request = Request::create('/settings/departments', 'GET', [], [], [], [
        'HTTP_X-Requested-With' => 'XMLHttpRequest',
    ]);
    $request->headers->set('X-Requested-With', 'XMLHttpRequest');
    $request->setLaravelSession(app('session.store'));
    $request->session()->start();
    (new NestTokenStore(app(Encrypter::class)))->put($request, DEPARTMENTS_NEST_TOKEN);

    return $request;
}

function bindDepartmentsNestAdminClient(): void
{
    app()->singleton(NestAdminApiClient::class, fn () => new NestAdminApiClient(
        new NestTokenStore(app(Encrypter::class)),
        DEPARTMENTS_NEST_BASE_URL,
        500,
        2000,
    ));
}

it('loads departments ajax list from Nest when nest mode and settings runtime are enabled', function () {
    config([
        'identity.mode' => 'nest',
        'identity.nest.runtime_settings_enabled' => true,
    ]);
    bindDepartmentsNestAdminClient();
    Auth::shouldUse('admin');

    $repo = Mockery::mock();
    $repo->shouldNotReceive('getAll');
    app()->instance('DepartmentCrudRepository', $repo);

    Http::fake([
        DEPARTMENTS_NEST_BASE_URL.'/settings/departments' => Http::response(
            [
                ['id' => '7', 'name' => 'Mathematics', 'active' => true, 'locale' => 'ar'],
            ],
            200,
            ['Content-Type' => 'application/json; charset=utf-8'],
        ),
    ]);

    $response = (new DepartmentController)->index(departmentsAjaxRequest());

    expect($response->getStatusCode())->toBe(200);
    $payload = $response->getData(true);
    expect($payload['data'])->toHaveCount(1)
        ->and($payload['data'][0]['name'])->toBe('Mathematics')
        ->and($payload['data'][0]['id'])->toBe('7');

    Http::assertSentCount(1);
    Http::assertSent(fn ($sent) => $sent->method() === 'GET'
        && $sent->url() === DEPARTMENTS_NEST_BASE_URL.'/settings/departments'
        && $sent->hasHeader('Authorization', 'Bearer '.DEPARTMENTS_NEST_TOKEN));
});

it('keeps departments ajax on the legacy repository with zero Nest calls when flags are off', function (string $mode, bool $settingsEnabled) {
    config([
        'identity.mode' => $mode,
        'identity.nest.runtime_settings_enabled' => $settingsEnabled,
    ]);
    Auth::shouldUse('admin');

    $repo = Mockery::mock();
    $repo->shouldReceive('getAll')
        ->once()
        ->andReturn(collect([
            (object) ['id' => 3, 'name' => 'Legacy Dept', 'active' => 1],
        ]));
    app()->instance('DepartmentCrudRepository', $repo);

    Http::fake();

    $request = Request::create('/settings/departments', 'GET', [], [], [], [
        'HTTP_X-Requested-With' => 'XMLHttpRequest',
    ]);
    $request->headers->set('X-Requested-With', 'XMLHttpRequest');

    $response = (new DepartmentController)->index($request);

    expect($response->getStatusCode())->toBe(200);
    $payload = $response->getData(true);
    expect($payload['data'])->toHaveCount(1)
        ->and($payload['data'][0]['name'])->toBe('Legacy Dept');

    Http::assertNothingSent();
})->with([
    'legacy default' => ['legacy', false],
    'legacy ignores settings flag' => ['legacy', true],
    'nest with settings rollback off' => ['nest', false],
]);
