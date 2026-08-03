<?php

use App\Http\Controllers\Admin\StudentAffairs\GroupController;
use App\Http\Controllers\Admin\StudentAffairs\StudentGroupController;
use App\Http\Requests\StudentAffairs\GroupRequest;
use App\Http\Requests\StudentAffairs\StudentGroupRequest;
use App\Identity\NestTokenStore;
use App\NestApi\NestAdminApiClient;
use App\RepositoryInterface\StudentGroupInterface;
use Illuminate\Contracts\Encryption\Encrypter;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Validator;

const GROUPS_NEST_BASE = 'http://127.0.0.1:3001/api/v1';
const GROUPS_NEST_TOKEN = 'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA';

function groupsAjaxRequest(string $uri): Request
{
    $request = Request::create($uri, 'GET', [], [], [], [
        'HTTP_X-Requested-With' => 'XMLHttpRequest',
    ]);
    $request->headers->set('X-Requested-With', 'XMLHttpRequest');
    $request->setLaravelSession(app('session.store'));
    $request->session()->start();
    (new NestTokenStore(app(Encrypter::class)))->put($request, GROUPS_NEST_TOKEN);

    return $request;
}

function groupsSessionRequest(string $method, string $uri, array $data = []): Request
{
    $request = Request::create($uri, $method, $data);
    $request->setLaravelSession(app('session.store'));
    $request->session()->start();
    (new NestTokenStore(app(Encrypter::class)))->put($request, GROUPS_NEST_TOKEN);

    return $request;
}

function enableGroupsNestMode(): void
{
    config([
        'identity.mode' => 'nest',
        'identity.nest.runtime_groups_enabled' => true,
    ]);
    app()->singleton(NestAdminApiClient::class, fn () => new NestAdminApiClient(
        new NestTokenStore(app(Encrypter::class)),
        GROUPS_NEST_BASE,
        500,
        2000,
    ));
    Auth::shouldUse('admin');
}

function bindGroupsLookupRepos(): void
{
    foreach ([
        'GroupsCrudRepository',
        'StudyClassCrudRepository',
        'SubjectCrudRepository',
        'TeacherCrudRepository',
        'ClassroomCrudRepository',
        'AcademicYearCrudRepository',
    ] as $binding) {
        $repo = Mockery::mock();
        $repo->shouldNotReceive('getAll');
        $repo->shouldNotReceive('create');
        $repo->shouldNotReceive('update');
        $repo->shouldNotReceive('delete');
        app()->instance($binding, $repo);
    }
}

function groupsForm(string $formClass, string $method, string $uri, array $data, array $rules)
{
    $base = groupsSessionRequest($method, $uri, $data);
    $form = $formClass::createFrom($base);
    $form->setContainer(app());
    $form->setRedirector(app('redirect'));
    $form->setValidator(Validator::make($data, $rules));

    return $form;
}

it('loads groups and student-groups ajax lists from Nest when groups runtime is enabled', function (
    string $controllerClass,
    string $nestPath,
    array $nestRow,
    string $assertKey,
    mixed $assertValue,
) {
    enableGroupsNestMode();
    bindGroupsLookupRepos();

    Http::fake([
        GROUPS_NEST_BASE.'/'.$nestPath => Http::response(
            [$nestRow],
            200,
            ['Content-Type' => 'application/json; charset=utf-8'],
        ),
    ]);

    if ($controllerClass === StudentGroupController::class) {
        $sgRepo = Mockery::mock(StudentGroupInterface::class);
        $sgRepo->shouldNotReceive('getAll');
        $controller = new StudentGroupController($sgRepo);
    } else {
        $controller = new GroupController;
    }

    $response = $controller->index(groupsAjaxRequest('/'.$nestPath));
    expect($response->getStatusCode())->toBe(200);
    $payload = $response->getData(true);
    expect($payload['data'])->toHaveCount(1)
        ->and($payload['data'][0][$assertKey])->toBe($assertValue);

    if ($controllerClass === GroupController::class) {
        expect(data_get($payload['data'][0], 'study_class.name'))->toBe('Class 3');
    }

    Http::assertSentCount(1);
})->with([
    'groups' => [
        GroupController::class,
        'groups/groups',
        [
            'id' => '1',
            'name' => 'Group A',
            'student_number' => 20,
            'study_class_id' => '3',
            'study_class_name' => 'Class 3',
            'active' => true,
        ],
        'name',
        'Group A',
    ],
    'student-groups' => [
        StudentGroupController::class,
        'groups/student-groups',
        [
            'id' => '2',
            'name' => 'Enrollment B',
            'student_group_count' => 5,
            'remain' => 15,
            'academic_year_id' => '1',
            'student_ids' => [],
        ],
        'name',
        'Enrollment B',
    ],
]);

it('keeps groups ajax list on legacy repository with zero Nest calls when flags are off', function () {
    config([
        'identity.mode' => 'legacy',
        'identity.nest.runtime_groups_enabled' => false,
    ]);
    Auth::shouldUse('admin');
    bindGroupsLookupRepos();

    $repo = Mockery::mock();
    $repo->shouldReceive('getAll')->once()->andReturn(collect([
        (object) [
            'id' => 1,
            'name' => 'Legacy Group',
            'student_number' => 10,
            'study_class' => (object) ['name' => 'Class 1'],
        ],
    ]));
    app()->instance('GroupsCrudRepository', $repo);
    Http::fake();

    $request = Request::create('/groups', 'GET', [], [], [], [
        'HTTP_X-Requested-With' => 'XMLHttpRequest',
    ]);
    $request->headers->set('X-Requested-With', 'XMLHttpRequest');

    $response = (new GroupController)->index($request);
    expect($response->getData(true)['data'][0]['name'])->toBe('Legacy Group');
    Http::assertNothingSent();
});

it('mutates groups through Nest when groups runtime is enabled', function () {
    enableGroupsNestMode();
    bindGroupsLookupRepos();

    Http::fake([
        GROUPS_NEST_BASE.'/groups/groups' => Http::response(
            ['id' => '9', 'name' => 'G1'],
            201,
            ['Content-Type' => 'application/json; charset=utf-8'],
        ),
        GROUPS_NEST_BASE.'/groups/groups/9' => Http::sequence()
            ->push(['id' => '9', 'name' => 'G1u'], 200, ['Content-Type' => 'application/json; charset=utf-8'])
            ->push(null, 204),
    ]);

    $payload = [
        'name' => 'G1',
        'academic_year_id' => 1,
        'study_class_id' => 2,
        'classroom_id' => 3,
        'subject_ids' => [4, 5],
        'teacher_ids' => [6, 7],
        'payment_student' => 100.5,
        'student_number' => 20,
        'save' => 'close',
    ];
    $rules = [
        'name' => 'required',
        'academic_year_id' => 'required',
        'study_class_id' => 'required',
        'classroom_id' => 'required',
        'subject_ids' => 'required|array',
        'teacher_ids' => 'required|array',
        'payment_student' => 'required',
        'student_number' => 'required',
    ];

    $controller = new GroupController;
    expect($controller->store(groupsForm(GroupRequest::class, 'POST', '/groups', $payload, $rules))->isRedirect())->toBeTrue();
    expect($controller->update(groupsForm(GroupRequest::class, 'PUT', '/groups/9', $payload + ['name' => 'G1u', 'locale' => 'ar'], $rules + ['locale' => 'nullable']), '9')->isRedirect())->toBeTrue();
    expect($controller->destroy(groupsSessionRequest('DELETE', '/groups/9'), '9')->isRedirect())->toBeTrue();

    Http::assertSent(fn ($sent) => $sent->method() === 'POST'
        && $sent->url() === GROUPS_NEST_BASE.'/groups/groups'
        && $sent['academic_year_id'] === '1'
        && $sent['subject_ids'] === ['4', '5']);
    Http::assertSentCount(3);
});

it('mutates student groups through Nest when groups runtime is enabled', function () {
    enableGroupsNestMode();
    bindGroupsLookupRepos();

    $sgRepo = Mockery::mock(StudentGroupInterface::class);
    $sgRepo->shouldNotReceive('create');
    $sgRepo->shouldNotReceive('update');
    $sgRepo->shouldNotReceive('delete');

    Http::fake([
        GROUPS_NEST_BASE.'/groups/student-groups' => Http::response(
            ['id' => '2', 'name' => 'EG'],
            201,
            ['Content-Type' => 'application/json; charset=utf-8'],
        ),
        GROUPS_NEST_BASE.'/groups/student-groups/2' => Http::sequence()
            ->push(['id' => '2', 'name' => 'EG'], 200, ['Content-Type' => 'application/json; charset=utf-8'])
            ->push(null, 204),
    ]);

    $controller = new StudentGroupController($sgRepo);
    $create = [
        'student_id' => [10, 11],
        'group_id' => 2,
        'academic_year_id' => 1,
        'save' => 'close',
    ];
    $rules = [
        'student_id' => 'required|array',
        'group_id' => 'required',
        'academic_year_id' => 'required',
    ];

    expect($controller->store(groupsForm(StudentGroupRequest::class, 'POST', '/student-groups', $create, $rules))->isRedirect())->toBeTrue();
    expect($controller->update(groupsForm(StudentGroupRequest::class, 'PUT', '/student-groups/2', $create, $rules), '2')->isRedirect())->toBeTrue();
    expect($controller->destroy(groupsSessionRequest('DELETE', '/student-groups/2'), '2')->isRedirect())->toBeTrue();

    Http::assertSent(fn ($sent) => $sent->method() === 'POST'
        && $sent->url() === GROUPS_NEST_BASE.'/groups/student-groups'
        && $sent['student_ids'] === ['10', '11']
        && $sent['group_id'] === '2');
    Http::assertSentCount(3);
});
