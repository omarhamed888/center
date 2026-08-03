<?php

use App\Http\Controllers\Admin\Settings\AcademicYearController;
use App\Http\Controllers\Admin\Settings\GradeSettingController;
use App\Http\Controllers\Admin\Settings\GradesController;
use App\Http\Controllers\Admin\Settings\StudyClassController;
use App\Http\Controllers\Admin\Settings\SubjectController;
use App\Http\Controllers\Admin\Settings\TotalGradeController;
use App\Http\Requests\Settings\AcademicYearRequest;
use App\Http\Requests\Settings\GradeSettingsRequest;
use App\Http\Requests\Settings\GradesRequest;
use App\Http\Requests\Settings\StudyClassRequest;
use App\Http\Requests\Settings\SubjectRequest;
use App\Http\Requests\Settings\TotalGradeRequest;
use App\Identity\NestTokenStore;
use App\NestApi\NestAdminApiClient;
use App\RepositoryInterface\GradeRepositoryInterface;
use Illuminate\Contracts\Encryption\Encrypter;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Validator;
use Modules\AdminRoleAuthModule\Http\Controllers\Settings\GeneralSettingsController;
use Modules\AdminRoleAuthModule\Http\Controllers\Settings\LanguagesController;
use Modules\AdminRoleAuthModule\Http\Requests\GeneralSettingsRequest;
use Modules\AdminRoleAuthModule\Http\Requests\LanguageRequest;
use Modules\AdminRoleAuthModule\RepositoryInterface\LanguagesRepositoryInterface;
use Modules\AdminRoleAuthModule\RepositoryInterface\SettingsRepositoryInterface;

const REMAINING_SETTINGS_NEST_BASE = 'http://127.0.0.1:3001/api/v1';
const REMAINING_SETTINGS_NEST_TOKEN = 'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA';

function remainingSettingsAjaxRequest(string $uri): Request
{
    $request = Request::create($uri, 'GET', [], [], [], [
        'HTTP_X-Requested-With' => 'XMLHttpRequest',
    ]);
    $request->headers->set('X-Requested-With', 'XMLHttpRequest');
    $request->setLaravelSession(app('session.store'));
    $request->session()->start();
    (new NestTokenStore(app(Encrypter::class)))->put($request, REMAINING_SETTINGS_NEST_TOKEN);

    return $request;
}

function remainingSettingsSessionRequest(string $method, string $uri, array $data = []): Request
{
    $request = Request::create($uri, $method, $data);
    $request->setLaravelSession(app('session.store'));
    $request->session()->start();
    (new NestTokenStore(app(Encrypter::class)))->put($request, REMAINING_SETTINGS_NEST_TOKEN);

    return $request;
}

function enableRemainingSettingsNestMode(): void
{
    config([
        'identity.mode' => 'nest',
        'identity.nest.runtime_settings_enabled' => true,
    ]);
    app()->singleton(NestAdminApiClient::class, fn () => new NestAdminApiClient(
        new NestTokenStore(app(Encrypter::class)),
        REMAINING_SETTINGS_NEST_BASE,
        500,
        2000,
    ));
    Auth::shouldUse('admin');
}

function remainingSettingsForm(string $formClass, string $method, string $uri, array $data, array $rules)
{
    $base = remainingSettingsSessionRequest($method, $uri, $data);
    $form = $formClass::createFrom($base);
    $form->setContainer(app());
    $form->setRedirector(app('redirect'));
    $form->setValidator(Validator::make($data, $rules));

    return $form;
}

it('loads remaining settings ajax lists from Nest when nest mode and settings runtime are enabled', function (
    string $controllerClass,
    string $nestPath,
    array $nestRow,
    string $assertKey,
    mixed $assertValue,
    array $requiredKeys = ['id', 'name', 'active'],
) {
    enableRemainingSettingsNestMode();

    Http::fake([
        REMAINING_SETTINGS_NEST_BASE.'/'.$nestPath => Http::response(
            [$nestRow],
            200,
            ['Content-Type' => 'application/json; charset=utf-8'],
        ),
    ]);

    foreach (['SubjectCrudRepository', 'DepartmentCrudRepository', 'TeacherCrudRepository'] as $binding) {
        if (! app()->bound($binding)) {
            app()->instance($binding, Mockery::mock());
        }
    }

    if ($controllerClass === GradesController::class) {
        $repo = Mockery::mock(GradeRepositoryInterface::class);
        $repo->shouldNotReceive('getAll');
        app()->instance(GradeRepositoryInterface::class, $repo);
        $controller = new GradesController($repo);
    } elseif ($controllerClass === LanguagesController::class) {
        $repo = Mockery::mock(LanguagesRepositoryInterface::class);
        $repo->shouldNotReceive('getAll');
        $controller = new LanguagesController($repo);
    } else {
        $controller = new $controllerClass;
    }

    $response = $controller->index(remainingSettingsAjaxRequest('/'.$nestPath));

    expect($response->getStatusCode())->toBe(200);
    $payload = $response->getData(true);
    expect($payload['data'])->toHaveCount(1)
        ->and($payload['data'][0][$assertKey])->toBe($assertValue);

    if ($controllerClass === SubjectController::class) {
        expect($payload['data'][0]['department'])->toBe('Science');
    }

    Http::assertSentCount(1);
})->with([
    'academic-years' => [
        AcademicYearController::class,
        'settings/academic-years',
        ['id' => '1', 'name' => '2025/2026', 'start_date' => '2025-09-01', 'end_date' => '2026-06-30', 'active' => true, 'locale' => 'ar'],
        'name',
        '2025/2026',
    ],
    'study-classes' => [
        StudyClassController::class,
        'settings/study-classes',
        ['id' => '2', 'name' => 'Class 1', 'active' => true, 'locale' => 'ar'],
        'name',
        'Class 1',
    ],
    'subjects' => [
        SubjectController::class,
        'settings/subjects',
        ['id' => '3', 'name' => 'Math', 'department_id' => '9', 'department_name' => 'Science', 'active' => true, 'locale' => 'ar'],
        'name',
        'Math',
    ],
    'grade-settings' => [
        GradeSettingController::class,
        'settings/grades',
        ['id' => '4', 'name' => 'A', 'color' => '#00ff00', 'active' => true, 'locale' => 'ar'],
        'name',
        'A',
    ],
    'languages' => [
        LanguagesController::class,
        'settings/languages',
        ['id' => '5', 'code' => 'ar', 'name' => 'Arabic', 'rtl' => true, 'active' => true, 'default' => true, 'image' => null, 'locale' => 'ar'],
        'name',
        'Arabic',
    ],
    'subject-grades' => [
        GradesController::class,
        'settings/subject-grades',
        ['id' => '6', 'subject_id' => '6', 'name' => 'Physics', 'final_grade' => 100, 'grading_type' => 'percentage', 'locale' => 'ar', 'bands' => []],
        'exam_name',
        'Physics',
    ],
    'total-grades' => [
        TotalGradeController::class,
        'settings/total-grades',
        ['id' => '7', 'final_grade' => 100, 'grading_type' => 'percentage', 'locale' => 'ar', 'ratings' => []],
        'final_grade',
        100,
    ],
]);

it('keeps remaining settings ajax lists on legacy repositories with zero Nest calls when flags are off', function () {
    config([
        'identity.mode' => 'legacy',
        'identity.nest.runtime_settings_enabled' => false,
    ]);
    Auth::shouldUse('admin');

    $repo = Mockery::mock();
    $repo->shouldReceive('getAll')->once()->andReturn(collect([
        (object) ['id' => 1, 'name' => 'Legacy Year', 'start_date' => '2024-01-01', 'end_date' => '2024-12-31', 'active' => 1],
    ]));
    app()->instance('AcademicYearCrudRepository', $repo);

    Http::fake();

    $request = Request::create('/settings/academic-years', 'GET', [], [], [], [
        'HTTP_X-Requested-With' => 'XMLHttpRequest',
    ]);
    $request->headers->set('X-Requested-With', 'XMLHttpRequest');

    $response = (new AcademicYearController)->index($request);

    expect($response->getStatusCode())->toBe(200);
    expect($response->getData(true)['data'][0]['name'])->toBe('Legacy Year');
    Http::assertNothingSent();
});

it('mutates academic years through Nest when nest mode and settings runtime are enabled', function () {
    enableRemainingSettingsNestMode();

    $repo = Mockery::mock();
    $repo->shouldNotReceive('create');
    $repo->shouldNotReceive('update');
    $repo->shouldNotReceive('delete');
    $repo->shouldNotReceive('active');
    app()->instance('AcademicYearCrudRepository', $repo);

    Http::fake([
        REMAINING_SETTINGS_NEST_BASE.'/settings/academic-years' => Http::response(
            ['id' => '10', 'name' => 'Y1', 'start_date' => '2025-01-01', 'end_date' => '2025-12-31', 'active' => true, 'locale' => 'ar'],
            201,
            ['Content-Type' => 'application/json; charset=utf-8'],
        ),
        REMAINING_SETTINGS_NEST_BASE.'/settings/academic-years/10' => Http::sequence()
            ->push(['id' => '10', 'name' => 'Y1 EN', 'start_date' => '2025-01-01', 'end_date' => '2025-12-31', 'active' => true, 'locale' => 'en'], 200, [
                'Content-Type' => 'application/json; charset=utf-8',
            ])
            ->push(null, 204),
        REMAINING_SETTINGS_NEST_BASE.'/settings/academic-years/change-active' => Http::response(
            ['type' => 'success', 'text' => 'Record activated successfully.'],
            200,
            ['Content-Type' => 'application/json; charset=utf-8'],
        ),
    ]);

    $controller = new AcademicYearController;

    expect($controller->store(remainingSettingsForm(
        AcademicYearRequest::class,
        'POST',
        '/settings/academic-years',
        ['name' => 'Y1', 'start_date' => '2025-01-01', 'end_date' => '2025-12-31'],
        ['name' => 'required', 'start_date' => 'required', 'end_date' => 'required'],
    ))->isRedirect())->toBeTrue();

    expect($controller->update(remainingSettingsForm(
        AcademicYearRequest::class,
        'PUT',
        '/settings/academic-years/10',
        ['locale' => 'en', 'name' => 'Y1 EN', 'start_date' => '2025-01-01', 'end_date' => '2025-12-31'],
        ['locale' => 'required', 'name' => 'required', 'start_date' => 'required', 'end_date' => 'required'],
    ), '10')->isRedirect())->toBeTrue();

    expect($controller->destroy(
        remainingSettingsSessionRequest('DELETE', '/settings/academic-years/10'),
        '10'
    )->isRedirect())->toBeTrue();

    $active = $controller->changeActive(remainingSettingsSessionRequest('POST', '/changeActive', [
        'id' => '10',
        'value' => 'true',
    ]));
    expect($active->getData(true)['type'])->toBe('success');
    Http::assertSentCount(4);
});

it('mutates study classes, subjects, and grade settings through Nest', function () {
    enableRemainingSettingsNestMode();

    foreach ([
        'StudyClassCrudRepository',
        'SubjectCrudRepository',
        'GradeSettingsCrudRepository',
        'DepartmentCrudRepository',
        'TeacherCrudRepository',
    ] as $binding) {
        $repo = Mockery::mock();
        $repo->shouldNotReceive('create');
        $repo->shouldNotReceive('update');
        $repo->shouldNotReceive('delete');
        $repo->shouldNotReceive('active');
        app()->instance($binding, $repo);
    }

    Http::fake([
        REMAINING_SETTINGS_NEST_BASE.'/settings/study-classes' => Http::response(['id' => '1', 'name' => 'C1', 'active' => true, 'locale' => 'ar'], 201, ['Content-Type' => 'application/json; charset=utf-8']),
        REMAINING_SETTINGS_NEST_BASE.'/settings/subjects' => Http::response(['id' => '2', 'name' => 'S1', 'department_id' => null, 'active' => true, 'locale' => 'ar'], 201, ['Content-Type' => 'application/json; charset=utf-8']),
        REMAINING_SETTINGS_NEST_BASE.'/settings/grades' => Http::response(['id' => '3', 'name' => 'G1', 'color' => '#fff', 'active' => true, 'locale' => 'ar'], 201, ['Content-Type' => 'application/json; charset=utf-8']),
    ]);

    expect((new StudyClassController)->store(remainingSettingsForm(
        StudyClassRequest::class, 'POST', '/settings/study-classes', ['name' => 'C1'], ['name' => 'required']
    ))->isRedirect())->toBeTrue();

    expect((new SubjectController)->store(remainingSettingsForm(
        SubjectRequest::class, 'POST', '/settings/subjects', ['name' => 'S1'], ['name' => 'required']
    ))->isRedirect())->toBeTrue();

    expect((new GradeSettingController)->store(remainingSettingsForm(
        GradeSettingsRequest::class, 'POST', '/settings/grades', ['name' => 'G1', 'color' => '#fff'], ['name' => 'required', 'color' => 'required']
    ))->isRedirect())->toBeTrue();

    Http::assertSentCount(3);
});

it('reads and updates general settings through Nest when nest mode and settings runtime are enabled', function () {
    enableRemainingSettingsNestMode();

    $repo = Mockery::mock(SettingsRepositoryInterface::class);
    $repo->shouldNotReceive('getGeneralSettings');
    $repo->shouldNotReceive('updateGeneralSettings');

    $sessionRequest = remainingSettingsSessionRequest('GET', '/settings/general');
    app()->instance('request', $sessionRequest);

    Http::fake([
        REMAINING_SETTINGS_NEST_BASE.'/settings/general*' => Http::sequence()
            ->push([
                'locale' => 'ar',
                'site' => [
                    'site_name' => 'Courses',
                    'site_description' => 'Desc',
                    'site_keywords' => 'kw',
                    'site_logo' => null,
                    'site_icon' => null,
                    'site_background_image' => null,
                ],
                'smtp' => [
                    'mail_host' => 'smtp.example',
                    'mail_port' => '587',
                    'mail_useremail' => 'a@b.c',
                    'mail_encryption' => 'tls',
                    'mail_password_configured' => false,
                ],
                'firebase' => [
                    'project_id' => 'p',
                    'sender_id' => '1',
                    'app_id' => 'a',
                    'api_key_configured' => false,
                ],
            ], 200, ['Content-Type' => 'application/json; charset=utf-8'])
            ->push([
                'locale' => 'ar',
                'site' => [
                    'site_name' => 'Courses 2',
                    'site_description' => 'Desc 2',
                    'site_keywords' => 'kw2',
                    'site_logo' => null,
                    'site_icon' => null,
                    'site_background_image' => null,
                ],
                'smtp' => [
                    'mail_host' => 'smtp.example',
                    'mail_port' => '587',
                    'mail_useremail' => 'a@b.c',
                    'mail_encryption' => 'tls',
                    'mail_password_configured' => false,
                ],
                'firebase' => [
                    'project_id' => 'p',
                    'sender_id' => '1',
                    'app_id' => 'a',
                    'api_key_configured' => false,
                ],
            ], 200, ['Content-Type' => 'application/json; charset=utf-8']),
    ]);

    $controller = new GeneralSettingsController($repo);
    $view = $controller->index();
    expect($view->getData()['settings']['site_name']->getProcessedValue())->toBe('Courses');

    $form = remainingSettingsForm(
        GeneralSettingsRequest::class,
        'PUT',
        '/settings/general',
        [
            'locale' => 'ar',
            'site_name' => 'Courses 2',
            'site_description' => 'Desc 2',
            'site_keywords' => 'kw2',
        ],
        [
            'locale' => 'required',
            'site_name' => 'required',
            'site_description' => 'required',
            'site_keywords' => 'required',
        ],
    );
    expect($controller->update($form)->isRedirect())->toBeTrue();

    Http::assertSent(fn ($sent) => $sent->method() === 'PUT'
        && str_contains($sent->url(), '/settings/general')
        && $sent['site_name'] === 'Courses 2');
});

it('mutates languages, total grades, and subject-grades bands through Nest', function () {
    enableRemainingSettingsNestMode();

    $langRepo = Mockery::mock(LanguagesRepositoryInterface::class);
    $langRepo->shouldNotReceive('create');
    $langRepo->shouldNotReceive('update');
    $langRepo->shouldNotReceive('delete');
    $langRepo->shouldNotReceive('active');
    $langRepo->shouldNotReceive('changeRtl');

    $gradeRepo = Mockery::mock(GradeRepositoryInterface::class);
    $gradeRepo->shouldNotReceive('create');
    $gradeRepo->shouldNotReceive('update');
    $gradeRepo->shouldNotReceive('delete');
    app()->instance(GradeRepositoryInterface::class, $gradeRepo);

    $totalRepo = Mockery::mock();
    $totalRepo->shouldNotReceive('create');
    $totalRepo->shouldNotReceive('delete');
    app()->instance('TotalGradesCrudRepository', $totalRepo);

    Http::fake([
        REMAINING_SETTINGS_NEST_BASE.'/settings/languages' => Http::response(
            ['id' => '8', 'code' => 'en', 'name' => 'English', 'rtl' => false, 'active' => true, 'default' => false, 'image' => null, 'locale' => 'ar'],
            201,
            ['Content-Type' => 'application/json; charset=utf-8'],
        ),
        REMAINING_SETTINGS_NEST_BASE.'/settings/languages/change-rtl' => Http::response(
            ['type' => 'success', 'text' => 'RTL toggle successfully.'],
            200,
            ['Content-Type' => 'application/json; charset=utf-8'],
        ),
        REMAINING_SETTINGS_NEST_BASE.'/settings/total-grades' => Http::response(
            ['id' => '9', 'final_grade' => 100, 'grading_type' => 'percentage', 'ratings' => []],
            201,
            ['Content-Type' => 'application/json; charset=utf-8'],
        ),
        REMAINING_SETTINGS_NEST_BASE.'/settings/subject-grades' => Http::response(
            ['id' => '6', 'subject_id' => '6', 'name' => 'Physics', 'final_grade' => 100, 'grading_type' => 'percentage', 'locale' => 'ar', 'bands' => []],
            201,
            ['Content-Type' => 'application/json; charset=utf-8'],
        ),
        REMAINING_SETTINGS_NEST_BASE.'/settings/subject-grades/6' => Http::sequence()
            ->push(
                ['id' => '6', 'subject_id' => '6', 'name' => 'Physics', 'final_grade' => 100, 'grading_type' => 'absolute', 'locale' => 'ar', 'bands' => []],
                200,
                ['Content-Type' => 'application/json; charset=utf-8'],
            )
            ->push(null, 204),
    ]);

    $languages = new LanguagesController($langRepo);
    expect($languages->store(remainingSettingsForm(
        LanguageRequest::class,
        'POST',
        '/settings/languages',
        ['code' => 'en', 'name' => 'English', 'default' => false, 'rtl' => false, 'image' => 'x'],
        ['code' => 'required', 'name' => 'required', 'default' => 'required', 'rtl' => 'required'],
    ))->isRedirect())->toBeTrue();

    $rtl = $languages->changeRtl(remainingSettingsSessionRequest('POST', '/rtl', [
        'id' => '8',
        'value' => 'true',
    ]));
    expect($rtl->getData(true)['type'])->toBe('success');

    expect((new TotalGradeController)->store(remainingSettingsForm(
        TotalGradeRequest::class,
        'POST',
        '/settings/total-grades',
        [
            'final_grade' => 100,
            'grading_type' => 'percentage',
            'grade_ids' => [1],
            'min_value' => [0],
            'max_value' => [100],
            'save' => 'close',
        ],
        [
            'final_grade' => 'required',
            'grading_type' => 'required',
            'grade_ids' => 'required|array',
            'min_value' => 'required|array',
            'max_value' => 'required|array',
        ],
    ))->isRedirect())->toBeTrue();

    $grades = new GradesController($gradeRepo);
    expect($grades->store(remainingSettingsForm(
        GradesRequest::class,
        'POST',
        '/settings/subject-grades',
        [
            'subject_id' => 6,
            'final_grade' => 100,
            'grading_type' => 'percentage',
            'name' => ['A'],
            'color' => ['#00ff00'],
            'min_value' => [90],
            'max_value' => [100],
            'save' => 'close',
        ],
        [
            'subject_id' => 'required',
            'final_grade' => 'required',
            'grading_type' => 'required',
            'name' => 'required|array',
            'color' => 'required|array',
            'min_value' => 'required|array',
            'max_value' => 'required|array',
        ],
    ))->isRedirect())->toBeTrue();

    expect($grades->update(remainingSettingsForm(
        GradesRequest::class,
        'PUT',
        '/settings/subject-grades/6',
        [
            'subject_id' => 6,
            'final_grade' => 100,
            'grading_type' => 'absolute',
            'name' => ['A'],
            'color' => ['#00ff00'],
            'min_value' => [90],
            'max_value' => [100],
            'save' => 'close',
        ],
        [
            'subject_id' => 'required',
            'final_grade' => 'required',
            'grading_type' => 'required',
            'name' => 'required|array',
            'color' => 'required|array',
            'min_value' => 'required|array',
            'max_value' => 'required|array',
        ],
    ), '6')->isRedirect())->toBeTrue();

    expect($grades->destroy(
        remainingSettingsSessionRequest('DELETE', '/settings/subject-grades/6'),
        '6'
    )->isRedirect())->toBeTrue();

    Http::assertSent(fn ($sent) => $sent->method() === 'POST'
        && $sent->url() === REMAINING_SETTINGS_NEST_BASE.'/settings/total-grades'
        && $sent['ratings'][0]['grade_settings_id'] === '1');

    Http::assertSent(fn ($sent) => $sent->method() === 'POST'
        && $sent->url() === REMAINING_SETTINGS_NEST_BASE.'/settings/subject-grades'
        && $sent['bands'][0]['name'] === 'A'
        && $sent['bands'][0]['color'] === '#00ff00');
});
