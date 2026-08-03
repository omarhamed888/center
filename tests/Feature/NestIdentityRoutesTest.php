<?php

use App\Authorization\NestAuthorizationGateway;
use App\Authorization\NestAuthorizationResponseDecoder;
use App\Identity\IdentityType;
use App\Identity\NestTokenStore;
use App\Models\Student;
use App\Models\Teacher;
use Illuminate\Contracts\Encryption\Encrypter;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Route;
use Illuminate\Support\Facades\Schema;
use Modules\AdminRoleAuthModule\Models\Admin;
use Modules\AdminRoleAuthModule\RepositoryInterface\SettingsRepositoryInterface;
use Spatie\Permission\PermissionRegistrar;

const ROUTED_IDENTITY_BASE_URL = 'http://127.0.0.1:3001/api/v1';
const ROUTED_IDENTITY_TOKEN = 'RRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRR';
const ROUTED_IDENTITY_SESSION_ID = '123e4567-e89b-42d3-a456-426614174001';

final class RoutedSettingValue
{
    public function __construct(public string $value = '') {}

    public function getProcessedValue(): string
    {
        return $this->value;
    }
}

final class RoutedSettingsRepository implements SettingsRepositoryInterface
{
    public function getGeneralSettings()
    {
        return collect([
            'site_background_image' => new RoutedSettingValue,
            'site_icon' => new RoutedSettingValue,
            'site_name' => new RoutedSettingValue('Courses'),
            'site_description' => new RoutedSettingValue('Courses'),
            'site_keywords' => new RoutedSettingValue('courses'),
        ]);
    }

    public function getSettingsByKey(string $key)
    {
        return null;
    }

    public function updateGeneralSettings(array $request)
    {
        return null;
    }

    public function updateSmtpSettings(array $request)
    {
        return null;
    }

    public function updateJsonTypeSettings(array $request, string $key)
    {
        return null;
    }
}

beforeEach(function () {
    routedIdentityEnvironment('nest');
    $this->refreshApplication();
    Tests\TestCase::assertSafeTestEnvironment();
    Http::preventStrayRequests();
    routedIdentitySchema();
    app()->instance(SettingsRepositoryInterface::class, new RoutedSettingsRepository);
    app(PermissionRegistrar::class)->forgetCachedPermissions();

    expect(config('identity.mode'))->toBe('nest')
        ->and(config('auth.guards.admin.driver'))->toBe('nest-session')
        ->and(config('auth.guards.teacher.driver'))->toBe('nest-session')
        ->and(config('auth.guards.student.driver'))->toBe('nest-session');
});

afterEach(function () {
    routedIdentityEnvironment('legacy');
});

function routedIdentityEnvironment(string $mode): void
{
    $values = [
        'API_MODE' => $mode,
        'NEST_IDENTITY_BASE_URL' => ROUTED_IDENTITY_BASE_URL,
        'NEST_IDENTITY_CONNECT_TIMEOUT_MS' => '500',
        'NEST_IDENTITY_REQUEST_TIMEOUT_MS' => '2000',
        'SESSION_DRIVER' => 'array',
    ];

    foreach ($values as $key => $value) {
        putenv("{$key}={$value}");
        $_ENV[$key] = $value;
        $_SERVER[$key] = $value;
    }
}

function routedIdentitySchema(): void
{
    Schema::create('features', function (Blueprint $blueprint) {
        $blueprint->id();
        $blueprint->string('feature')->unique();
        $blueprint->timestamp('active_at')->nullable();
    });

    foreach (['admins', 'teachers', 'students'] as $table) {
        Schema::create($table, function (Blueprint $blueprint) {
            $blueprint->unsignedBigInteger('id')->primary();
            $blueprint->string('name');
            $blueprint->string('code')->unique();
            $blueprint->string('user_name')->unique();
            $blueprint->string('password');
            $blueprint->boolean('active')->default(true);
            $blueprint->string('image')->nullable();
            $blueprint->softDeletes();
            $blueprint->rememberToken();
        });
    }

    $permissionMigration = require base_path('Modules/AdminRoleAuthModule/database/migrations/2024_10_16_190841_create_permission_tables.php');
    $permissionMigration->up();
}

function routedInsertProfile(IdentityType $type, bool $active = true, ?string $deletedAt = null): void
{
    DB::table($type->value.'s')->insert([
        'id' => 1,
        'name' => ucfirst($type->value),
        'code' => strtoupper($type->value).'1',
        'user_name' => $type->value.'1',
        'password' => 'not-used-by-the-nest-bridge',
        'active' => $active,
        'image' => null,
        'deleted_at' => $deletedAt,
        'remember_token' => null,
    ]);
}

function routedDate(int $offsetSeconds, string $milliseconds = '000'): string
{
    return (new DateTimeImmutable("{$offsetSeconds} seconds", new DateTimeZone('UTC')))
        ->format('Y-m-d\TH:i:s').".{$milliseconds}Z";
}

function routedPrincipal(IdentityType $type): array
{
    return ['type' => $type->value, 'id' => '1'];
}

function routedLoginPayload(IdentityType $type): array
{
    return [
        'token' => ROUTED_IDENTITY_TOKEN,
        'tokenType' => 'Bearer',
        'principal' => routedPrincipal($type),
        'expiresAt' => routedDate(3600),
        'confirmedAt' => routedDate(-10),
    ];
}

function routedMePayload(IdentityType $type, ?string $confirmedAt = null, int $expiryOffset = 3500): array
{
    return [
        'principal' => routedPrincipal($type),
        'session' => [
            'id' => ROUTED_IDENTITY_SESSION_ID,
            'issuedAt' => routedDate(-60),
            'expiresAt' => routedDate($expiryOffset),
            'confirmedAt' => $confirmedAt,
        ],
    ];
}

function routedCiphertext(): string
{
    return app(Encrypter::class)->encryptString(ROUTED_IDENTITY_TOKEN);
}

it('routes Nest login through the correct principal guard and dashboard', function (IdentityType $type) {
    routedInsertProfile($type);
    Http::fakeSequence()
        ->push(routedLoginPayload($type), 201, ['Content-Type' => 'application/json'])
        ->push(routedMePayload($type, routedDate(-10)), 200, ['Content-Type' => 'application/json']);

    $response = $this->post('/admin/login', [
        'code' => strtoupper($type->value).'1',
        'password' => 'secret',
        'remember' => 'on',
    ]);

    $response->assertRedirect(route($type->value.'.dashboard'))
        ->assertSessionHas(NestTokenStore::SESSION_KEY, fn ($ciphertext) => is_string($ciphertext)
            && $ciphertext !== ROUTED_IDENTITY_TOKEN);
    expect(serialize(session()->all()))->not->toContain(ROUTED_IDENTITY_TOKEN)
        ->and(session()->has('auth.password_confirmed_at'))->toBeFalse();
    Http::assertSentCount(2);
    Http::assertSent(fn ($request) => $request->url() === ROUTED_IDENTITY_BASE_URL.'/auth/login'
        && $request['remember'] === false);
})->with([
    'admin' => IdentityType::Admin,
    'teacher' => IdentityType::Teacher,
    'student' => IdentityType::Student,
]);

it('authenticates a real routed request with the selected custom guard', function (IdentityType $type) {
    routedInsertProfile($type);
    Route::middleware(['web', 'auth:'.$type->value])->get('/_identity/guard/'.$type->value, function (Request $request) use ($type) {
        return response()->json([
            'guard' => auth()->getDefaultDriver(),
            'id' => (string) $request->user($type->value)?->getAuthIdentifier(),
        ]);
    });
    Http::fakeSequence()->push(routedMePayload($type), 200, ['Content-Type' => 'application/json']);

    $this->withSession([NestTokenStore::SESSION_KEY => routedCiphertext()])
        ->getJson('/_identity/guard/'.$type->value)
        ->assertOk()
        ->assertExactJson(['guard' => $type->value, 'id' => '1']);
    Http::assertSentCount(1);
})->with([
    'admin' => IdentityType::Admin,
    'teacher' => IdentityType::Teacher,
    'student' => IdentityType::Student,
]);

it('uses authoritative Nest freshness through the routed password-confirm middleware', function (bool $fresh) {
    routedInsertProfile(IdentityType::Admin);
    Route::middleware(['web', 'auth:admin', 'identity.password.confirm:admin.password.confirm,1'])
        ->get('/_identity/password-protected', fn () => response()->json(['allowed' => true]));
    $confirmedAt = $fresh ? routedDate(-10) : routedDate(-10801);
    Http::fakeSequence()->push(routedMePayload(IdentityType::Admin, $confirmedAt), 200, ['Content-Type' => 'application/json']);

    $response = $this->withSession([NestTokenStore::SESSION_KEY => routedCiphertext()])
        ->getJson('/_identity/password-protected');

    if ($fresh) {
        $response->assertOk()->assertExactJson(['allowed' => true]);
    } else {
        $response->assertStatus(423)->assertExactJson(['message' => 'Password confirmation required.']);
    }
    Http::assertSentCount(1);
})->with([
    'fresh confirmation' => true,
    'stale confirmation' => false,
]);

it('routes the existing confirmation endpoints through Nest authority', function () {
    routedInsertProfile(IdentityType::Admin);
    $confirmedWholeSecond = routedDate(-2);
    Http::fakeSequence()
        ->push(routedMePayload(IdentityType::Admin), 200, ['Content-Type' => 'application/json'])
        ->push(routedMePayload(IdentityType::Admin), 200, ['Content-Type' => 'application/json'])
        ->push(['confirmedAt' => str_replace('.000Z', '.987Z', $confirmedWholeSecond)], 201, ['Content-Type' => 'application/json'])
        ->push(routedMePayload(IdentityType::Admin, $confirmedWholeSecond), 200, ['Content-Type' => 'application/json']);

    $this->withSession([
        NestTokenStore::SESSION_KEY => routedCiphertext(),
        'auth.password_confirmed_at' => time() + 10800,
    ])->get('/admin/confirm-password')
        ->assertOk()
        ->assertSee('name="password"', false)
        ->assertSessionMissing('auth.password_confirmed_at');
    Http::assertSentCount(1);

    $this->withSession([
        NestTokenStore::SESSION_KEY => routedCiphertext(),
        'url.intended' => '/admin/dashboard',
    ])->post('/admin/confirm-password', ['password' => 'secret'])
        ->assertRedirect('/admin/dashboard')
        ->assertSessionMissing('auth.password_confirmed_at');
    Http::assertSentCount(4);
});

it('rejects inactive and deleted local profiles on a routed Nest guard boundary', function (bool $active, ?string $deletedAt) {
    routedInsertProfile(IdentityType::Admin, $active, $deletedAt);
    Route::middleware(['web', 'auth:admin'])
        ->get('/_identity/local-profile', fn () => response()->json(['must_not_run' => true]));
    Http::fakeSequence()->push(routedMePayload(IdentityType::Admin), 200, ['Content-Type' => 'application/json']);

    $this->withSession([NestTokenStore::SESSION_KEY => routedCiphertext()])
        ->getJson('/_identity/local-profile')
        ->assertUnauthorized();
    Http::assertSentCount(1);
})->with([
    'inactive' => [false, null],
    'soft deleted' => [true, '2026-08-01 00:00:00'],
]);

it('preserves real Spatie permission middleware allow and deny behavior', function (bool $allowed) {
    routedInsertProfile(IdentityType::Admin);
    DB::table('permissions')->insert([
        'id' => 1,
        'name' => 'bridge-access',
        'guard_name' => 'admin',
        'created_at' => now(),
        'updated_at' => now(),
    ]);
    if ($allowed) {
        DB::table('model_has_permissions')->insert([
            'permission_id' => 1,
            'model_type' => Admin::class,
            'model_id' => 1,
        ]);
    }
    app(PermissionRegistrar::class)->forgetCachedPermissions();
    Route::middleware(['web', 'auth:admin', 'permission:bridge-access'])
        ->get('/_identity/permission', fn () => response()->json(['allowed' => true]));
    Http::fakeSequence()->push(routedMePayload(IdentityType::Admin), 200, ['Content-Type' => 'application/json']);

    $response = $this->withSession([NestTokenStore::SESSION_KEY => routedCiphertext()])
        ->getJson('/_identity/permission');

    $allowed
        ? $response->assertOk()->assertExactJson(['allowed' => true])
        : $response->assertForbidden();
    Http::assertSentCount(1);
})->with([
    'allowed' => true,
    'denied' => false,
]);

it('keeps the track-financials rollback path on real Spatie with no authorization call', function (IdentityType $type, string $modelClass, bool $allowed) {
    routedInsertProfile($type);
    config(['identity.nest.runtime_authorization_enabled' => false]);
    DB::table('permissions')->insert([
        'id' => 1,
        'name' => 'View Track Financials Report',
        'guard_name' => $type->value,
        'created_at' => now(),
        'updated_at' => now(),
    ]);
    if ($allowed) {
        DB::table('model_has_permissions')->insert([
            'permission_id' => 1,
            'model_type' => $modelClass,
            'model_id' => 1,
        ]);
    }
    app(PermissionRegistrar::class)->forgetCachedPermissions();
    Route::middleware(['web', 'auth:'.$type->value, 'authorization.track-financials'])
        ->get('/_authorization/legacy/'.$type->value, fn () => response()->json(['allowed' => true]));
    Http::fakeSequence()->push(routedMePayload($type), 200, ['Content-Type' => 'application/json']);

    $response = $this->withSession([NestTokenStore::SESSION_KEY => routedCiphertext()])
        ->getJson('/_authorization/legacy/'.$type->value);

    $allowed
        ? $response->assertOk()->assertExactJson(['allowed' => true])
        : $response->assertForbidden();
    Http::assertSentCount(1);
    Http::assertNotSent(fn ($sent) => str_ends_with($sent->url(), '/authorization/check'));
})->with([
    'admin allowed' => [IdentityType::Admin, Admin::class, true],
    'admin denied' => [IdentityType::Admin, Admin::class, false],
    'teacher allowed' => [IdentityType::Teacher, Teacher::class, true],
    'teacher denied' => [IdentityType::Teacher, Teacher::class, false],
    'student allowed' => [IdentityType::Student, Student::class, true],
    'student denied' => [IdentityType::Student, Student::class, false],
]);

it('uses Nest as the sole track-financials authority for every principal type', function (IdentityType $type, bool $allowed) {
    routedInsertProfile($type);
    config(['identity.nest.runtime_authorization_enabled' => true]);
    app()->singleton(NestAuthorizationGateway::class, fn () => new NestAuthorizationGateway(
        new NestTokenStore(app(Encrypter::class)),
        new NestAuthorizationResponseDecoder,
        ROUTED_IDENTITY_BASE_URL,
        500,
        2000,
    ));
    Route::middleware(['web', 'auth:'.$type->value, 'authorization.track-financials'])
        ->get('/_authorization/nest/'.$type->value, fn () => response()->json(['controller' => true]));
    Http::fakeSequence()
        ->push(routedMePayload($type), 200, ['Content-Type' => 'application/json'])
        ->push(['allowed' => $allowed], $allowed ? 200 : 403, ['Content-Type' => 'application/json']);

    $response = $this->withSession([NestTokenStore::SESSION_KEY => routedCiphertext()])
        ->getJson('/_authorization/nest/'.$type->value);

    $allowed
        ? $response->assertOk()->assertExactJson(['controller' => true])
        : $response->assertForbidden();
    Http::assertSentCount(2);
    Http::assertSent(fn ($sent) => str_ends_with($sent->url(), '/authorization/check')
        && $sent->data() === [
            'resourceKey' => 'reports.track-financials',
            'actionKey' => 'view',
        ]);
})->with([
    'admin allowed' => [IdentityType::Admin, true],
    'admin denied' => [IdentityType::Admin, false],
    'teacher allowed' => [IdentityType::Teacher, true],
    'teacher denied' => [IdentityType::Teacher, false],
    'student allowed' => [IdentityType::Student, true],
    'student denied' => [IdentityType::Student, false],
]);

it('logs out through the real unguarded role route without resolving me', function (IdentityType $type, int $status) {
    $ciphertext = routedCiphertext();
    Http::fakeSequence()->push(
        $status === 204 ? '' : ['message' => 'unavailable'],
        $status,
        $status === 204 ? [] : ['Content-Type' => 'application/json'],
    );
    $this->withSession([
        NestTokenStore::SESSION_KEY => $ciphertext,
        'sensitive' => 'must-be-removed',
    ]);
    $oldId = session()->getId();
    $oldCsrf = session()->token();

    $response = $this->withHeader('Accept', 'application/json')
        ->post('/'.$type->value.'/logout', ['_token' => $oldCsrf]);

    if ($status === 204) {
        $response->assertRedirect('/admin/login');
    } else {
        $response->assertStatus(503)->assertExactJson(['message' => 'Service unavailable.']);
    }
    $response->assertSessionMissing(NestTokenStore::SESSION_KEY)
        ->assertSessionMissing('sensitive');
    expect(session()->getId())->not->toBe($oldId)
        ->and(session()->token())->not->toBe($oldCsrf);
    Http::assertSentCount(1);
    Http::assertSent(fn ($request) => $request->url() === ROUTED_IDENTITY_BASE_URL.'/auth/logout'
        && $request->hasHeader('Authorization', 'Bearer '.ROUTED_IDENTITY_TOKEN));
    Http::assertNotSent(fn ($request) => $request->url() === ROUTED_IDENTITY_BASE_URL.'/auth/me');
})->with([
    'admin success' => [IdentityType::Admin, 204],
    'teacher success' => [IdentityType::Teacher, 204],
    'student success' => [IdentityType::Student, 204],
    'admin outage' => [IdentityType::Admin, 503],
    'teacher outage' => [IdentityType::Teacher, 503],
    'student outage' => [IdentityType::Student, 503],
]);

it('matches Nest credential input limits before any upstream request', function () {
    $tooLong = str_repeat('x', 256);

    $this->from('/admin/login')
        ->post('/admin/login', ['code' => $tooLong, 'password' => $tooLong])
        ->assertRedirect('/admin/login')
        ->assertSessionHasErrors(['code', 'password']);
    Http::assertNothingSent();
});

it('matches the Nest confirmation password limit before its upstream endpoint', function () {
    routedInsertProfile(IdentityType::Admin);
    Http::fakeSequence()->push(routedMePayload(IdentityType::Admin), 200, ['Content-Type' => 'application/json']);

    $this->withSession([NestTokenStore::SESSION_KEY => routedCiphertext()])
        ->from('/admin/confirm-password')
        ->post('/admin/confirm-password', ['password' => str_repeat('x', 256)])
        ->assertRedirect('/admin/confirm-password')
        ->assertSessionHasErrors(['password']);
    Http::assertSentCount(1);
    Http::assertNotSent(fn ($request) => $request->url() === ROUTED_IDENTITY_BASE_URL.'/auth/password/confirm');
});
