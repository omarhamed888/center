<?php

use App\Http\Controllers\Admin\StudentController;
use App\Http\Controllers\Admin\TeacherController;
use App\Http\Requests\Student\StudentRequest;
use App\Http\Requests\Teacher\TeacherRequest;
use App\Identity\NestTokenStore;
use App\NestApi\NestAdminApiClient;
use Illuminate\Contracts\Encryption\Encrypter;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Validator;
use Modules\AdminRoleAuthModule\Http\Controllers\AdminsController;
use Modules\AdminRoleAuthModule\Http\Requests\Admin\AdminRequest;
use Modules\AdminRoleAuthModule\RepositoryInterface\RolesRepositoryInterface;

const PEOPLE_NEST_BASE = 'http://127.0.0.1:3001/api/v1';
const PEOPLE_NEST_TOKEN = 'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA';

function peopleAjaxRequest(string $uri): Request
{
    $request = Request::create($uri, 'GET', [], [], [], [
        'HTTP_X-Requested-With' => 'XMLHttpRequest',
    ]);
    $request->headers->set('X-Requested-With', 'XMLHttpRequest');
    $request->setLaravelSession(app('session.store'));
    $request->session()->start();
    (new NestTokenStore(app(Encrypter::class)))->put($request, PEOPLE_NEST_TOKEN);

    return $request;
}

function peopleSessionRequest(string $method, string $uri, array $data = []): Request
{
    $request = Request::create($uri, $method, $data);
    $request->setLaravelSession(app('session.store'));
    $request->session()->start();
    (new NestTokenStore(app(Encrypter::class)))->put($request, PEOPLE_NEST_TOKEN);

    return $request;
}

function enablePeopleNestMode(): void
{
    config([
        'identity.mode' => 'nest',
        'identity.nest.runtime_people_enabled' => true,
    ]);
    app()->singleton(NestAdminApiClient::class, fn () => new NestAdminApiClient(
        new NestTokenStore(app(Encrypter::class)),
        PEOPLE_NEST_BASE,
        500,
        2000,
    ));
    Auth::shouldUse('admin');
}

function peopleRolesRepo(): RolesRepositoryInterface
{
    $roles = Mockery::mock(RolesRepositoryInterface::class);
    $roles->shouldReceive('getRolesByGuard')->andReturn(collect());

    return $roles;
}

function peopleForm(string $formClass, string $method, string $uri, array $data, array $rules)
{
    $base = peopleSessionRequest($method, $uri, $data);
    $form = $formClass::createFrom($base);
    $form->setContainer(app());
    $form->setRedirector(app('redirect'));
    $form->setValidator(Validator::make($data, $rules));

    return $form;
}

it('loads people ajax lists from Nest when nest mode and people runtime are enabled', function (
    string $controllerClass,
    string $repository,
    string $nestPath,
    string $expectedName,
) {
    enablePeopleNestMode();

    $repo = Mockery::mock();
    $repo->shouldNotReceive('getAll');
    app()->instance($repository, $repo);

    if ($controllerClass === StudentController::class) {
        foreach (['TypeCrudRepository', 'GroupsCrudRepository', 'PaymentStatusCrudRepository'] as $binding) {
            app()->instance($binding, Mockery::mock());
        }
    }

    Http::fake([
        PEOPLE_NEST_BASE.'/'.$nestPath => Http::response([
            ['id' => '1', 'name' => $expectedName, 'user_name' => 'u1', 'phone' => '01000000000', 'active' => true, 'role' => 'Teacher'],
        ], 200, ['Content-Type' => 'application/json; charset=utf-8']),
    ]);

    $controller = new $controllerClass(peopleRolesRepo());
    $response = $controller->index(peopleAjaxRequest('/'.$nestPath));

    expect($response->getStatusCode())->toBe(200);
    $payload = $response->getData(true);
    expect($payload['data'])->toHaveCount(1)
        ->and($payload['data'][0]['name'])->toBe($expectedName)
        ->and($payload['data'][0]['role'])->toBe('Teacher');

    Http::assertSentCount(1);
})->with([
    'teachers' => [TeacherController::class, 'TeacherCrudRepository', 'people/teachers', 'Alice'],
    'students' => [StudentController::class, 'StudentCrudRepository', 'people/students', 'Bob'],
    'admins' => [AdminsController::class, 'AdminCrudRepository', 'people/admins', 'Carol'],
]);

it('keeps people ajax lists on legacy repositories with zero Nest calls when flags are off', function () {
    config([
        'identity.mode' => 'legacy',
        'identity.nest.runtime_people_enabled' => false,
    ]);
    Auth::shouldUse('admin');

    $repo = Mockery::mock();
    $repo->shouldReceive('getAll')->once()->andReturn(collect([
        (object) [
            'id' => 1,
            'name' => 'Legacy Teacher',
            'active' => 1,
            'role' => (object) ['name' => 'Teacher'],
        ],
    ]));
    app()->instance('TeacherCrudRepository', $repo);
    Http::fake();

    $request = Request::create('/teachers', 'GET', [], [], [], [
        'HTTP_X-Requested-With' => 'XMLHttpRequest',
    ]);
    $request->headers->set('X-Requested-With', 'XMLHttpRequest');

    $response = (new TeacherController(peopleRolesRepo()))->index($request);
    expect($response->getData(true)['data'][0]['name'])->toBe('Legacy Teacher');
    Http::assertNothingSent();
});

it('mutates teachers through Nest when nest mode and people runtime are enabled', function () {
    enablePeopleNestMode();

    $repo = Mockery::mock();
    $repo->shouldNotReceive('create');
    $repo->shouldNotReceive('update');
    $repo->shouldNotReceive('delete');
    $repo->shouldNotReceive('active');
    app()->instance('TeacherCrudRepository', $repo);

    Http::fake([
        PEOPLE_NEST_BASE.'/people/teachers' => Http::response(
            ['id' => '11', 'name' => 'T1', 'active' => true],
            201,
            ['Content-Type' => 'application/json; charset=utf-8'],
        ),
        PEOPLE_NEST_BASE.'/people/teachers/11' => Http::sequence()
            ->push(['id' => '11', 'name' => 'T1u', 'active' => true], 200, ['Content-Type' => 'application/json; charset=utf-8'])
            ->push(null, 204),
        PEOPLE_NEST_BASE.'/people/teachers/change-active' => Http::response(
            ['type' => 'success', 'text' => 'ok'],
            200,
            ['Content-Type' => 'application/json; charset=utf-8'],
        ),
    ]);

    $controller = new TeacherController(peopleRolesRepo());
    $createData = [
        'name' => 'T1',
        'user_name' => 't1',
        'phone' => '01011111111',
        'whatsapp' => '01011111111',
        'role' => 'Teacher',
        'employment_type' => 'full_time',
        'save' => 'close',
    ];

    expect($controller->store(peopleForm(
        TeacherRequest::class, 'POST', '/teachers', $createData,
        ['name' => 'required', 'user_name' => 'required', 'phone' => 'required', 'whatsapp' => 'required', 'role' => 'required', 'employment_type' => 'required']
    ))->isRedirect())->toBeTrue();

    expect($controller->update(peopleForm(
        TeacherRequest::class, 'PUT', '/teachers/11', $createData + ['name' => 'T1u'],
        ['name' => 'required', 'user_name' => 'required', 'phone' => 'required', 'whatsapp' => 'required', 'role' => 'required', 'employment_type' => 'required']
    ), '11')->isRedirect())->toBeTrue();

    expect($controller->destroy(peopleSessionRequest('DELETE', '/teachers/11'), '11')->isRedirect())->toBeTrue();

    $active = $controller->changeActive(peopleSessionRequest('POST', '/changeActive', ['id' => '11', 'value' => 'false']));
    expect($active->getData(true)['type'])->toBe('success');
    Http::assertSentCount(4);
});

it('mutates students and admins through Nest when people runtime is enabled', function () {
    enablePeopleNestMode();

    foreach (['StudentCrudRepository', 'AdminCrudRepository', 'TypeCrudRepository', 'GroupsCrudRepository', 'PaymentStatusCrudRepository'] as $binding) {
        $repo = Mockery::mock();
        $repo->shouldNotReceive('create');
        $repo->shouldNotReceive('delete');
        app()->instance($binding, $repo);
    }

    Http::fake([
        PEOPLE_NEST_BASE.'/people/students' => Http::response(['id' => '21', 'name' => 'S1'], 201, ['Content-Type' => 'application/json; charset=utf-8']),
        PEOPLE_NEST_BASE.'/people/admins' => Http::response(['id' => '31', 'name' => 'A1'], 201, ['Content-Type' => 'application/json; charset=utf-8']),
    ]);

    expect((new StudentController(peopleRolesRepo()))->store(peopleForm(
        StudentRequest::class,
        'POST',
        '/students',
        [
            'name' => 'S1',
            'phone' => '01022222222',
            'whatsapp' => '01022222222',
            'type_id' => 1,
            'role' => 'Student',
            'group_ids' => [5],
            'payment_status_id' => 1,
            'save' => 'close',
        ],
        [
            'name' => 'required',
            'phone' => 'required',
            'whatsapp' => 'required',
            'type_id' => 'required',
            'role' => 'required',
            'group_ids' => 'required|array',
            'payment_status_id' => 'required',
        ]
    ))->isRedirect())->toBeTrue();

    expect((new AdminsController(peopleRolesRepo()))->store(peopleForm(
        AdminRequest::class,
        'POST',
        '/admins',
        [
            'name' => 'A1',
            'user_name' => 'a1',
            'phone' => '01033333333',
            'password' => 'password1',
            'password_confirmation' => 'password1',
            'role' => 'Super Admin',
            'save' => 'close',
        ],
        [
            'name' => 'required',
            'user_name' => 'required',
            'phone' => 'required',
            'password' => 'required',
            'password_confirmation' => 'required',
            'role' => 'required',
        ]
    ))->isRedirect())->toBeTrue();

    Http::assertSent(fn ($sent) => $sent->method() === 'POST'
        && $sent->url() === PEOPLE_NEST_BASE.'/people/students'
        && $sent['type_id'] === '1'
        && $sent['group_ids'] === ['5']);
    Http::assertSentCount(2);
});
