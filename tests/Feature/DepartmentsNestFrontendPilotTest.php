<?php

use App\Http\Controllers\Admin\Settings\DepartmentController;
use App\Http\Requests\Settings\DepartmentRequest;
use App\Identity\NestTokenStore;
use App\NestApi\NestAdminApiClient;
use Illuminate\Contracts\Encryption\Encrypter;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Validator;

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

function departmentsSessionRequest(string $method, string $uri, array $data = []): Request
{
    $request = Request::create($uri, $method, $data);
    $request->setLaravelSession(app('session.store'));
    $request->session()->start();
    (new NestTokenStore(app(Encrypter::class)))->put($request, DEPARTMENTS_NEST_TOKEN);

    return $request;
}

function departmentsFormRequest(string $method, array $data, array $rules): DepartmentRequest
{
    $base = departmentsSessionRequest($method, '/settings/departments', $data);
    $form = DepartmentRequest::createFrom($base);
    $form->setContainer(app());
    $form->setRedirector(app('redirect'));
    $form->setValidator(Validator::make($data, $rules));

    return $form;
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

function enableDepartmentsNestMode(): void
{
    config([
        'identity.mode' => 'nest',
        'identity.nest.runtime_settings_enabled' => true,
    ]);
    bindDepartmentsNestAdminClient();
    Auth::shouldUse('admin');
}

it('loads departments ajax list from Nest when nest mode and settings runtime are enabled', function () {
    enableDepartmentsNestMode();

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

it('creates a department through Nest when nest mode and settings runtime are enabled', function () {
    enableDepartmentsNestMode();

    $repo = Mockery::mock();
    $repo->shouldNotReceive('create');
    app()->instance('DepartmentCrudRepository', $repo);

    Http::fake([
        DEPARTMENTS_NEST_BASE_URL.'/settings/departments' => Http::response(
            ['id' => '9', 'name' => 'Science', 'active' => true, 'locale' => 'ar'],
            201,
            ['Content-Type' => 'application/json; charset=utf-8'],
        ),
    ]);

    $response = (new DepartmentController)->store(
        departmentsFormRequest('POST', ['name' => 'Science'], ['name' => 'required|string'])
    );

    expect($response->isRedirect())->toBeTrue();
    Http::assertSentCount(1);
    Http::assertSent(fn ($sent) => $sent->method() === 'POST'
        && $sent->url() === DEPARTMENTS_NEST_BASE_URL.'/settings/departments'
        && $sent['name'] === 'Science'
        && $sent->hasHeader('Authorization', 'Bearer '.DEPARTMENTS_NEST_TOKEN));
});

it('updates a department through Nest when nest mode and settings runtime are enabled', function () {
    enableDepartmentsNestMode();

    $repo = Mockery::mock();
    $repo->shouldNotReceive('update');
    app()->instance('DepartmentCrudRepository', $repo);

    Http::fake([
        DEPARTMENTS_NEST_BASE_URL.'/settings/departments/9' => Http::response(
            ['id' => '9', 'name' => 'Physics', 'active' => true, 'locale' => 'en'],
            200,
            ['Content-Type' => 'application/json; charset=utf-8'],
        ),
    ]);

    $response = (new DepartmentController)->update(
        departmentsFormRequest('PUT', ['locale' => 'en', 'name' => 'Physics'], [
            'locale' => 'required|string',
            'name' => 'required|string',
        ]),
        '9'
    );

    expect($response->isRedirect())->toBeTrue();
    Http::assertSentCount(1);
    Http::assertSent(fn ($sent) => $sent->method() === 'PUT'
        && $sent->url() === DEPARTMENTS_NEST_BASE_URL.'/settings/departments/9'
        && $sent['locale'] === 'en'
        && $sent['name'] === 'Physics');
});

it('deletes a department through Nest when nest mode and settings runtime are enabled', function () {
    enableDepartmentsNestMode();

    $repo = Mockery::mock();
    $repo->shouldNotReceive('delete');
    app()->instance('DepartmentCrudRepository', $repo);

    Http::fake([
        DEPARTMENTS_NEST_BASE_URL.'/settings/departments/9' => Http::response(null, 204),
    ]);

    $response = (new DepartmentController)->destroy(
        departmentsSessionRequest('DELETE', '/settings/departments/9'),
        '9'
    );

    expect($response->isRedirect())->toBeTrue();
    Http::assertSentCount(1);
    Http::assertSent(fn ($sent) => $sent->method() === 'DELETE'
        && $sent->url() === DEPARTMENTS_NEST_BASE_URL.'/settings/departments/9');
});

it('toggles department active through Nest when nest mode and settings runtime are enabled', function () {
    enableDepartmentsNestMode();

    $repo = Mockery::mock();
    $repo->shouldNotReceive('active');
    app()->instance('DepartmentCrudRepository', $repo);

    Http::fake([
        DEPARTMENTS_NEST_BASE_URL.'/settings/departments/change-active' => Http::response(
            ['type' => 'success', 'text' => 'Record activated successfully.'],
            200,
            ['Content-Type' => 'application/json; charset=utf-8'],
        ),
    ]);

    $response = (new DepartmentController)->changeActive(
        departmentsSessionRequest('POST', '/settings/departments/changeActive', [
            'id' => '9',
            'value' => 'true',
        ])
    );

    expect($response->getStatusCode())->toBe(200)
        ->and($response->getData(true))->toMatchArray([
            'type' => 'success',
            'text' => 'Record activated successfully.',
        ]);

    Http::assertSentCount(1);
    Http::assertSent(fn ($sent) => $sent->method() === 'POST'
        && $sent->url() === DEPARTMENTS_NEST_BASE_URL.'/settings/departments/change-active'
        && $sent['id'] === '9'
        && $sent['value'] === 'true');
});

it('keeps department mutations on the legacy repository with zero Nest calls when flags are off', function () {
    config([
        'identity.mode' => 'legacy',
        'identity.nest.runtime_settings_enabled' => false,
    ]);
    Auth::shouldUse('admin');

    $repo = Mockery::mock();
    $repo->shouldReceive('create')->once()->with(['name' => 'Legacy'])->andReturn(true);
    $repo->shouldReceive('update')->once()->with('3', ['locale' => 'ar', 'name' => 'Legacy'])->andReturn(true);
    $repo->shouldReceive('delete')->once()->with('3')->andReturn(true);
    $repo->shouldReceive('active')->once()->with('3', 'false')->andReturn(response()->json([
        'type' => 'success',
        'text' => 'Record deactivated successfully.',
    ]));
    app()->instance('DepartmentCrudRepository', $repo);

    Http::fake();

    $controller = new DepartmentController;

    expect($controller->store(
        departmentsFormRequest('POST', ['name' => 'Legacy'], ['name' => 'required|string'])
    )->isRedirect())->toBeTrue();

    expect($controller->update(
        departmentsFormRequest('PUT', ['locale' => 'ar', 'name' => 'Legacy'], [
            'locale' => 'required|string',
            'name' => 'required|string',
        ]),
        '3'
    )->isRedirect())->toBeTrue();

    expect($controller->destroy(Request::create('/settings/departments/3', 'DELETE'), '3')->isRedirect())->toBeTrue();

    $active = $controller->changeActive(Request::create('/settings/departments/changeActive', 'POST', [
        'id' => '3',
        'value' => 'false',
    ]));
    expect($active->getData(true)['type'])->toBe('success');

    Http::assertNothingSent();
});
