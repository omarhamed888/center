<?php

use App\Http\Controllers\Admin\Settings\ClassroomController;
use App\Http\Controllers\Admin\Settings\DailyStudyController;
use App\Http\Controllers\Admin\Settings\ExpensesTypeController;
use App\Http\Controllers\Admin\Settings\HomeworkStatusController;
use App\Http\Controllers\Admin\Settings\PaymentStatusController;
use App\Http\Controllers\Admin\Settings\StudentBehaviorController;
use App\Http\Controllers\Admin\Settings\TypeController;
use App\Http\Requests\Settings\HomeworkStatusRequest;
use App\Http\Requests\Settings\TypeRequest;
use App\Identity\NestTokenStore;
use App\NestApi\NestAdminApiClient;
use Illuminate\Contracts\Encryption\Encrypter;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Validator;

const SETTINGS_NEST_BASE_URL = 'http://127.0.0.1:3001/api/v1';
const SETTINGS_NEST_TOKEN = 'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA';

function settingsNestAjaxRequest(string $uri): Request
{
    $request = Request::create($uri, 'GET', [], [], [], [
        'HTTP_X-Requested-With' => 'XMLHttpRequest',
    ]);
    $request->headers->set('X-Requested-With', 'XMLHttpRequest');
    $request->setLaravelSession(app('session.store'));
    $request->session()->start();
    (new NestTokenStore(app(Encrypter::class)))->put($request, SETTINGS_NEST_TOKEN);

    return $request;
}

function settingsNestSessionRequest(string $method, string $uri, array $data = []): Request
{
    $request = Request::create($uri, $method, $data);
    $request->setLaravelSession(app('session.store'));
    $request->session()->start();
    (new NestTokenStore(app(Encrypter::class)))->put($request, SETTINGS_NEST_TOKEN);

    return $request;
}

function bindSettingsNestAdminClient(): void
{
    app()->singleton(NestAdminApiClient::class, fn () => new NestAdminApiClient(
        new NestTokenStore(app(Encrypter::class)),
        SETTINGS_NEST_BASE_URL,
        500,
        2000,
    ));
}

function enableSettingsNestMode(): void
{
    config([
        'identity.mode' => 'nest',
        'identity.nest.runtime_settings_enabled' => true,
    ]);
    bindSettingsNestAdminClient();
    Auth::shouldUse('admin');
}

function settingsTypeFormRequest(string $method, array $data, array $rules): TypeRequest
{
    $base = settingsNestSessionRequest($method, '/settings/types', $data);
    $form = TypeRequest::createFrom($base);
    $form->setContainer(app());
    $form->setRedirector(app('redirect'));
    $form->setValidator(Validator::make($data, $rules));

    return $form;
}

function settingsHomeworkFormRequest(string $method, array $data, array $rules): HomeworkStatusRequest
{
    $base = settingsNestSessionRequest($method, '/settings/homework-status', $data);
    $form = HomeworkStatusRequest::createFrom($base);
    $form->setContainer(app());
    $form->setRedirector(app('redirect'));
    $form->setValidator(Validator::make($data, $rules));

    return $form;
}

it('loads settings reference ajax lists from Nest when nest mode and settings runtime are enabled', function (
    string $controllerClass,
    string $repository,
    string $nestPath,
    array $nestRow,
    string $expectedName,
) {
    enableSettingsNestMode();

    $repo = Mockery::mock();
    $repo->shouldNotReceive('getAll');
    app()->instance($repository, $repo);

    Http::fake([
        SETTINGS_NEST_BASE_URL.'/'.$nestPath => Http::response(
            [$nestRow],
            200,
            ['Content-Type' => 'application/json; charset=utf-8'],
        ),
    ]);

    $response = (new $controllerClass)->index(settingsNestAjaxRequest('/'.$nestPath));

    expect($response->getStatusCode())->toBe(200);
    $payload = $response->getData(true);
    expect($payload['data'])->toHaveCount(1)
        ->and($payload['data'][0]['name'])->toBe($expectedName);

    Http::assertSentCount(1);
    Http::assertSent(fn ($sent) => $sent->method() === 'GET'
        && $sent->url() === SETTINGS_NEST_BASE_URL.'/'.$nestPath
        && $sent->hasHeader('Authorization', 'Bearer '.SETTINGS_NEST_TOKEN));
})->with([
    'types' => [
        TypeController::class,
        'TypeCrudRepository',
        'settings/types',
        ['id' => '1', 'name' => 'Online', 'active' => true, 'locale' => 'ar'],
        'Online',
    ],
    'classrooms' => [
        ClassroomController::class,
        'ClassroomCrudRepository',
        'settings/classrooms',
        ['id' => '2', 'name' => 'Room A', 'active' => true, 'locale' => 'ar'],
        'Room A',
    ],
    'homework-statuses' => [
        HomeworkStatusController::class,
        'HomeworkStatusCrudRepository',
        'settings/homework-statuses',
        ['id' => '3', 'name' => 'Done', 'color' => '#00ff00', 'active' => true, 'locale' => 'ar'],
        'Done',
    ],
    'payment-statuses' => [
        PaymentStatusController::class,
        'PaymentStatusCrudRepository',
        'settings/payment-statuses',
        ['id' => '4', 'name' => 'Paid', 'color' => '#0000ff', 'active' => true, 'locale' => 'ar'],
        'Paid',
    ],
    'behaviors' => [
        StudentBehaviorController::class,
        'StudentBehaviorsCrudRepository',
        'settings/behaviors',
        ['id' => '5', 'name' => 'Excellent', 'color' => '#abcdef', 'active' => true, 'locale' => 'ar'],
        'Excellent',
    ],
    'daily-studies' => [
        DailyStudyController::class,
        'DailyStudysCrudRepository',
        'settings/daily-studies',
        ['id' => '6', 'name' => 'Reading', 'color' => '#123456', 'active' => true, 'locale' => 'ar'],
        'Reading',
    ],
    'expense-types' => [
        ExpensesTypeController::class,
        'ExpensesTypeCrudRepository',
        'settings/expense-types',
        ['id' => '7', 'name' => 'Rent', 'active' => true, 'locale' => 'ar'],
        'Rent',
    ],
]);

it('keeps settings reference ajax lists on legacy repositories with zero Nest calls when flags are off', function (
    string $controllerClass,
    string $repository,
    string $legacyName,
) {
    config([
        'identity.mode' => 'legacy',
        'identity.nest.runtime_settings_enabled' => false,
    ]);
    Auth::shouldUse('admin');

    $repo = Mockery::mock();
    $repo->shouldReceive('getAll')
        ->once()
        ->andReturn(collect([
            (object) ['id' => 1, 'name' => $legacyName, 'active' => 1, 'color' => '#fff'],
        ]));
    app()->instance($repository, $repo);

    Http::fake();

    $request = Request::create('/settings/pilot', 'GET', [], [], [], [
        'HTTP_X-Requested-With' => 'XMLHttpRequest',
    ]);
    $request->headers->set('X-Requested-With', 'XMLHttpRequest');

    $response = (new $controllerClass)->index($request);

    expect($response->getStatusCode())->toBe(200);
    $payload = $response->getData(true);
    expect($payload['data'])->toHaveCount(1)
        ->and($payload['data'][0]['name'])->toBe($legacyName);

    Http::assertNothingSent();
})->with([
    'types' => [TypeController::class, 'TypeCrudRepository', 'Legacy Type'],
    'classrooms' => [ClassroomController::class, 'ClassroomCrudRepository', 'Legacy Room'],
    'homework-statuses' => [HomeworkStatusController::class, 'HomeworkStatusCrudRepository', 'Legacy HW'],
    'payment-statuses' => [PaymentStatusController::class, 'PaymentStatusCrudRepository', 'Legacy Pay'],
    'behaviors' => [StudentBehaviorController::class, 'StudentBehaviorsCrudRepository', 'Legacy Behavior'],
    'daily-studies' => [DailyStudyController::class, 'DailyStudysCrudRepository', 'Legacy Study'],
    'expense-types' => [ExpensesTypeController::class, 'ExpensesTypeCrudRepository', 'Legacy Expense'],
]);

it('mutates types through Nest when nest mode and settings runtime are enabled', function () {
    enableSettingsNestMode();

    $repo = Mockery::mock();
    $repo->shouldNotReceive('create');
    $repo->shouldNotReceive('update');
    $repo->shouldNotReceive('delete');
    $repo->shouldNotReceive('active');
    app()->instance('TypeCrudRepository', $repo);

    Http::fake([
        SETTINGS_NEST_BASE_URL.'/settings/types' => Http::sequence()
            ->push(['id' => '8', 'name' => 'Hybrid', 'active' => true, 'locale' => 'ar'], 201, [
                'Content-Type' => 'application/json; charset=utf-8',
            ]),
        SETTINGS_NEST_BASE_URL.'/settings/types/8' => Http::sequence()
            ->push(['id' => '8', 'name' => 'Hybrid EN', 'active' => true, 'locale' => 'en'], 200, [
                'Content-Type' => 'application/json; charset=utf-8',
            ])
            ->push(null, 204),
        SETTINGS_NEST_BASE_URL.'/settings/types/change-active' => Http::response(
            ['type' => 'success', 'text' => 'Record activated successfully.'],
            200,
            ['Content-Type' => 'application/json; charset=utf-8'],
        ),
    ]);

    $controller = new TypeController;

    expect($controller->store(
        settingsTypeFormRequest('POST', ['name' => 'Hybrid'], ['name' => 'required|string'])
    )->isRedirect())->toBeTrue();

    expect($controller->update(
        settingsTypeFormRequest('PUT', ['locale' => 'en', 'name' => 'Hybrid EN'], [
            'locale' => 'required|string',
            'name' => 'required|string',
        ]),
        '8'
    )->isRedirect())->toBeTrue();

    expect($controller->destroy(
        settingsNestSessionRequest('DELETE', '/settings/types/8'),
        '8'
    )->isRedirect())->toBeTrue();

    $active = $controller->changeActive(
        settingsNestSessionRequest('POST', '/settings/types/changeActive', [
            'id' => '8',
            'value' => 'true',
        ])
    );
    expect($active->getData(true)['type'])->toBe('success');

    Http::assertSentCount(4);
});

it('mutates homework statuses through Nest when nest mode and settings runtime are enabled', function () {
    enableSettingsNestMode();

    $repo = Mockery::mock();
    $repo->shouldNotReceive('create');
    $repo->shouldNotReceive('update');
    $repo->shouldNotReceive('delete');
    $repo->shouldNotReceive('active');
    app()->instance('HomeworkStatusCrudRepository', $repo);

    Http::fake([
        SETTINGS_NEST_BASE_URL.'/settings/homework-statuses' => Http::response(
            ['id' => '11', 'name' => 'Pending', 'color' => '#ffaa00', 'active' => true, 'locale' => 'ar'],
            201,
            ['Content-Type' => 'application/json; charset=utf-8'],
        ),
        SETTINGS_NEST_BASE_URL.'/settings/homework-statuses/11' => Http::sequence()
            ->push(
                ['id' => '11', 'name' => 'Pending EN', 'color' => '#ffbb00', 'active' => true, 'locale' => 'en'],
                200,
                ['Content-Type' => 'application/json; charset=utf-8'],
            )
            ->push(null, 204),
        SETTINGS_NEST_BASE_URL.'/settings/homework-statuses/change-active' => Http::response(
            ['type' => 'success', 'text' => 'Record deactivated successfully.'],
            200,
            ['Content-Type' => 'application/json; charset=utf-8'],
        ),
    ]);

    $controller = new HomeworkStatusController;

    expect($controller->store(
        settingsHomeworkFormRequest('POST', ['name' => 'Pending', 'color' => '#ffaa00'], [
            'name' => 'required|string',
            'color' => 'required|string',
        ])
    )->isRedirect())->toBeTrue();

    expect($controller->update(
        settingsHomeworkFormRequest('PUT', [
            'locale' => 'en',
            'name' => 'Pending EN',
            'color' => '#ffbb00',
        ], [
            'locale' => 'required|string',
            'name' => 'required|string',
            'color' => 'required|string',
        ]),
        '11'
    )->isRedirect())->toBeTrue();

    expect($controller->destroy(
        settingsNestSessionRequest('DELETE', '/settings/homework-statuses/11'),
        '11'
    )->isRedirect())->toBeTrue();

    $active = $controller->changeActive(
        settingsNestSessionRequest('POST', '/settings/homework-statuses/changeActive', [
            'id' => '11',
            'value' => 'false',
        ])
    );
    expect($active->getData(true)['type'])->toBe('success');

    Http::assertSentCount(4);
    Http::assertSent(fn ($sent) => $sent->method() === 'POST'
        && $sent->url() === SETTINGS_NEST_BASE_URL.'/settings/homework-statuses'
        && $sent['name'] === 'Pending'
        && $sent['color'] === '#ffaa00');
});

it('keeps type mutations on the legacy repository with zero Nest calls when flags are off', function () {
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
    app()->instance('TypeCrudRepository', $repo);

    Http::fake();

    $controller = new TypeController;

    expect($controller->store(
        settingsTypeFormRequest('POST', ['name' => 'Legacy'], ['name' => 'required|string'])
    )->isRedirect())->toBeTrue();

    expect($controller->update(
        settingsTypeFormRequest('PUT', ['locale' => 'ar', 'name' => 'Legacy'], [
            'locale' => 'required|string',
            'name' => 'required|string',
        ]),
        '3'
    )->isRedirect())->toBeTrue();

    expect($controller->destroy(Request::create('/settings/types/3', 'DELETE'), '3')->isRedirect())->toBeTrue();

    $active = $controller->changeActive(Request::create('/settings/types/changeActive', 'POST', [
        'id' => '3',
        'value' => 'false',
    ]));
    expect($active->getData(true)['type'])->toBe('success');

    Http::assertNothingSent();
});
