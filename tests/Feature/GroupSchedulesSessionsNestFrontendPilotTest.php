<?php

use App\Http\Controllers\Admin\StudentAffairs\GroupScheduleController;
use App\Http\Controllers\Admin\StudentAffairs\GroupSessionController;
use App\Http\Requests\StudentAffairs\DailyFollowUpRequest;
use App\Http\Requests\StudentAffairs\GroupScheduleRequest;
use App\Http\Requests\StudentAffairs\GroupSessionRequest;
use App\Http\Requests\StudentAffairs\StudentAttendanceRequest;
use App\Identity\NestTokenStore;
use App\NestApi\NestAdminApiClient;
use App\RepositoryInterface\GroupScheduleInterface;
use App\RepositoryInterface\GroupSessionInterface;
use Illuminate\Contracts\Encryption\Encrypter;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Validator;

const GS_NEST_BASE = 'http://127.0.0.1:3001/api/v1';
const GS_NEST_TOKEN = 'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA';

function gsAjaxRequest(string $uri): Request
{
    $request = Request::create($uri, 'GET', [], [], [], [
        'HTTP_X-Requested-With' => 'XMLHttpRequest',
    ]);
    $request->headers->set('X-Requested-With', 'XMLHttpRequest');
    $request->setLaravelSession(app('session.store'));
    $request->session()->start();
    (new NestTokenStore(app(Encrypter::class)))->put($request, GS_NEST_TOKEN);

    return $request;
}

function gsSessionRequest(string $method, string $uri, array $data = []): Request
{
    $request = Request::create($uri, $method, $data);
    $request->setLaravelSession(app('session.store'));
    $request->session()->start();
    (new NestTokenStore(app(Encrypter::class)))->put($request, GS_NEST_TOKEN);

    return $request;
}

function enableGsNestMode(): void
{
    config([
        'identity.mode' => 'nest',
        'identity.nest.runtime_groups_enabled' => true,
    ]);
    app()->singleton(NestAdminApiClient::class, fn () => new NestAdminApiClient(
        new NestTokenStore(app(Encrypter::class)),
        GS_NEST_BASE,
        500,
        2000,
    ));
    Auth::shouldUse('admin');
}

function gsForm(string $formClass, string $method, string $uri, array $data, array $rules)
{
    $base = gsSessionRequest($method, $uri, $data);
    $form = $formClass::createFrom($base);
    $form->setContainer(app());
    $form->setRedirector(app('redirect'));
    $form->setValidator(Validator::make($data, $rules));

    return $form;
}

function bindGsSessionLookups(): void
{
    foreach (['HomeworkStatusCrudRepository', 'StudentBehaviorsCrudRepository', 'AcademicYearCrudRepository', 'DailyStudysCrudRepository'] as $binding) {
        app()->instance($binding, Mockery::mock());
    }
}

it('loads group schedules and sessions ajax lists from Nest when groups runtime is enabled', function () {
    enableGsNestMode();

    $scheduleRepo = Mockery::mock(GroupScheduleInterface::class);
    $scheduleRepo->shouldNotReceive('getAll');
    $sessionRepo = Mockery::mock(GroupSessionInterface::class);
    $sessionRepo->shouldNotReceive('getDataTableData');
    bindGsSessionLookups();

    Http::fake([
        GS_NEST_BASE.'/groups/group-schedules' => Http::response([
            [
                'group_id' => '1',
                'subject_id' => '2',
                'group_name' => 'Group Alpha',
                'subject_name' => 'Math',
                'teacher_name' => 'Sara',
                'study_class_name' => 'Class 1',
                'classroom_name' => 'Room A',
                'time_slots' => [
                    ['id' => '10', 'day_of_week' => 1, 'start_time' => '09:00', 'end_time' => '10:00'],
                ],
            ],
        ], 200, ['Content-Type' => 'application/json; charset=utf-8']),
        GS_NEST_BASE.'/groups/group-sessions' => Http::response([
            [
                'id' => '5',
                'group_id' => '1',
                'teacher_id' => '3',
                'subject_id' => '2',
                'group_name' => 'Group Alpha',
                'teacher_name' => 'Sara',
                'subject_name' => 'Math',
                'academic_year_id' => '1',
                'session_date' => '2026-08-03 14:30',
                'count_active' => 2,
                'student_attendance' => [],
            ],
        ], 200, ['Content-Type' => 'application/json; charset=utf-8']),
    ]);

    $scheduleResponse = (new GroupScheduleController($scheduleRepo))->index(gsAjaxRequest('/group-schedules'));
    expect($scheduleResponse->getStatusCode())->toBe(200);
    $schedulePayload = $scheduleResponse->getData(true);
    expect($schedulePayload['data'])->toHaveCount(1)
        ->and($schedulePayload['data'][0]['group_id'])->toBe('1')
        ->and($schedulePayload['data'][0]['start_time'])->toBe('09:00')
        ->and($schedulePayload['data'][0]['subject_name'])->toBe('Math')
        ->and($schedulePayload['data'][0]['teacher_name'])->toBe('Sara')
        ->and(data_get($schedulePayload['data'][0], 'group.name'))->toBe('Group Alpha')
        ->and(data_get($schedulePayload['data'][0], 'group.study_class.name'))->toBe('Class 1')
        ->and(data_get($schedulePayload['data'][0], 'group.classroom.name'))->toBe('Room A');

    $sessionResponse = (new GroupSessionController($sessionRepo))->index(gsAjaxRequest('/group-sessions'));
    expect($sessionResponse->getStatusCode())->toBe(200);
    $sessionPayload = $sessionResponse->getData(true);
    expect($sessionPayload['data'])->toHaveCount(1)
        ->and($sessionPayload['data'][0]['session_date'])->toBe('2026-08-03 14:30')
        ->and($sessionPayload['data'][0]['group_name'])->toBe('Group Alpha')
        ->and($sessionPayload['data'][0]['teacher_name'])->toBe('Sara')
        ->and($sessionPayload['data'][0]['subject_name'])->toBe('Math');

    Http::assertSentCount(2);
});

it('keeps group schedules ajax list on legacy repository with zero Nest calls when flags are off', function () {
    config([
        'identity.mode' => 'legacy',
        'identity.nest.runtime_groups_enabled' => false,
    ]);
    Auth::shouldUse('admin');

    $repo = Mockery::mock(GroupScheduleInterface::class);
    $repo->shouldReceive('getAll')->once()->andReturn(collect([
        (object) [
            'id' => 1,
            'group_id' => 1,
            'subject_id' => 2,
            'day_of_week' => 0,
            'start_time' => '08:00',
            'subject_name' => 'Math',
            'teacher_name' => 'T1',
            'group' => (object) [
                'name' => 'G1',
                'study_class' => (object) ['name' => 'C1'],
                'classroom' => (object) ['name' => 'R1'],
            ],
        ],
    ]));
    Http::fake();

    $request = Request::create('/group-schedules', 'GET', [], [], [], [
        'HTTP_X-Requested-With' => 'XMLHttpRequest',
    ]);
    $request->headers->set('X-Requested-With', 'XMLHttpRequest');

    $response = (new GroupScheduleController($repo))->index($request);
    expect($response->getData(true)['data'][0]['start_time'])->toBe('08:00');
    Http::assertNothingSent();
});

it('mutates group schedules through Nest when groups runtime is enabled', function () {
    enableGsNestMode();
    $repo = Mockery::mock(GroupScheduleInterface::class);
    $repo->shouldNotReceive('create');
    $repo->shouldNotReceive('update');
    $repo->shouldNotReceive('delete');

    Http::fake([
        GS_NEST_BASE.'/groups/group-schedules' => Http::response(
            ['group_id' => '1', 'subject_id' => '2', 'time_slots' => []],
            201,
            ['Content-Type' => 'application/json; charset=utf-8'],
        ),
        GS_NEST_BASE.'/groups/group-schedules/1/2' => Http::sequence()
            ->push(['group_id' => '1', 'subject_id' => '2', 'time_slots' => []], 200, ['Content-Type' => 'application/json; charset=utf-8'])
            ->push(null, 204),
    ]);

    $payload = [
        'group_id' => 1,
        'subject_id' => 2,
        'time_slots' => [
            ['day_of_week' => 1, 'start_time' => '09:00', 'end_time' => '10:00'],
        ],
        'save' => 'close',
    ];
    $rules = [
        'group_id' => 'required',
        'subject_id' => 'required',
        'time_slots' => 'required|array',
    ];

    $controller = new GroupScheduleController($repo);
    expect($controller->store(gsForm(GroupScheduleRequest::class, 'POST', '/group-schedules', $payload, $rules))->isRedirect())->toBeTrue();
    expect($controller->update(gsForm(GroupScheduleRequest::class, 'PUT', '/group-schedules/1/2', $payload, $rules), '1', '2')->isRedirect())->toBeTrue();
    expect($controller->destroy(gsSessionRequest('DELETE', '/group-schedules/1/2'), '1', '2')->isRedirect())->toBeTrue();

    Http::assertSent(fn ($sent) => $sent->method() === 'POST'
        && $sent->url() === GS_NEST_BASE.'/groups/group-schedules'
        && $sent['group_id'] === '1'
        && $sent['time_slots'][0]['day_of_week'] === 1);
    Http::assertSentCount(3);
});

it('mutates group sessions attendance and daily-follow-up through Nest when groups runtime is enabled', function () {
    enableGsNestMode();
    bindGsSessionLookups();
    $repo = Mockery::mock(GroupSessionInterface::class);
    $repo->shouldNotReceive('create');
    $repo->shouldNotReceive('update');
    $repo->shouldNotReceive('delete');
    $repo->shouldNotReceive('updateStudentAttendance');
    $repo->shouldNotReceive('updateDailyFollowUp');

    Http::fake([
        GS_NEST_BASE.'/groups/group-sessions' => Http::response(
            ['id' => '9', 'group_id' => '1', 'subject_id' => '2', 'session_date' => '2026-08-03 09:00'],
            201,
            ['Content-Type' => 'application/json; charset=utf-8'],
        ),
        GS_NEST_BASE.'/groups/group-sessions/9' => Http::sequence()
            ->push(['id' => '9'], 200, ['Content-Type' => 'application/json; charset=utf-8'])
            ->push(null, 204),
        GS_NEST_BASE.'/groups/group-sessions/9/attendance' => Http::response(
            ['id' => '9'],
            200,
            ['Content-Type' => 'application/json; charset=utf-8'],
        ),
        GS_NEST_BASE.'/groups/group-sessions/9/daily-follow-up' => Http::response(
            ['id' => '9'],
            200,
            ['Content-Type' => 'application/json; charset=utf-8'],
        ),
    ]);

    $controller = new GroupSessionController($repo);

    $create = [
        'group_id' => 1,
        'subject_id' => 2,
        'start_date' => '2026-08-03',
        'start_time' => '09:00',
    ];
    expect($controller->store(gsForm(GroupSessionRequest::class, 'POST', '/group-sessions', $create, [
        'group_id' => 'required',
        'subject_id' => 'required',
        'start_date' => 'nullable',
        'start_time' => 'nullable',
    ]))->isRedirect())->toBeTrue();

    expect($controller->update(gsForm(GroupSessionRequest::class, 'PUT', '/group-sessions/9', [
        'group_id' => 1,
        'start_date' => '2026-08-04',
        'start_time' => '10:00',
    ], [
        'group_id' => 'required',
        'start_date' => 'nullable',
        'start_time' => 'nullable',
    ]), '9')->isRedirect())->toBeTrue();

    expect($controller->updateStudentAttendance(gsForm(StudentAttendanceRequest::class, 'POST', '/attendance/9', [
        'student_id' => [7, 8],
        'save' => 'close',
    ], [
        'student_id' => 'array',
    ]), '9')->isRedirect())->toBeTrue();

    expect($controller->updateDailyFollowUp(gsForm(DailyFollowUpRequest::class, 'POST', '/daily/9', [
        'student_ids' => [7],
        'homework_status_ids' => ['7' => 1],
        'student_behavior_ids' => ['7' => 2],
        'daily_study_ids' => ['7' => 3],
        'notes' => ['7' => 'ok'],
        'save' => 'close',
    ], [
        'homework_status_ids' => 'required|array',
        'student_behavior_ids' => 'required|array',
        'daily_study_ids' => 'required|array',
        'notes' => 'nullable|array',
    ]), '9')->isRedirect())->toBeTrue();

    expect($controller->destroy(gsSessionRequest('DELETE', '/group-sessions/9'), '9')->isRedirect())->toBeTrue();

    Http::assertSent(fn ($sent) => $sent->method() === 'PUT'
        && $sent->url() === GS_NEST_BASE.'/groups/group-sessions/9/attendance'
        && $sent['student_id'] === ['7', '8']);
    Http::assertSent(fn ($sent) => $sent->method() === 'PUT'
        && $sent->url() === GS_NEST_BASE.'/groups/group-sessions/9/daily-follow-up'
        && $sent['student_ids'] === ['7']
        && $sent['homework_status_ids']['7'] === '1');
    Http::assertSentCount(5);
});
