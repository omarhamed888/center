<?php

use App\Auth\NestSessionGuard;
use App\Contracts\IdentityGateway;
use App\Http\Middleware\IdentityPasswordConfirmationMiddleware;
use App\Identity\Exceptions\IdentityAuthenticationFailed;
use App\Identity\Exceptions\IdentityProtocolException;
use App\Identity\Exceptions\IdentityServiceUnavailable;
use App\Identity\IdentityMode;
use App\Identity\IdentityPrincipal;
use App\Identity\IdentitySession;
use App\Identity\IdentityType;
use App\Identity\LocalIdentityProfileResolver;
use App\Identity\NestIdentityGateway;
use App\Identity\NestResponseDecoder;
use App\Identity\NestTokenStore;
use Illuminate\Contracts\Auth\Factory as AuthFactory;
use Illuminate\Contracts\Encryption\Encrypter;
use Illuminate\Contracts\Routing\ResponseFactory;
use Illuminate\Contracts\Routing\UrlGenerator;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Http\Request;
use Illuminate\Session\ArraySessionHandler;
use Illuminate\Session\Store;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Route;
use Illuminate\Support\Facades\Schema;
use Modules\AdminRoleAuthModule\Http\Controllers\Auth\AuthenticatedSessionController;

const IDENTITY_BASE_URL = 'http://127.0.0.1:3001/api/v1';
const IDENTITY_TOKEN = 'TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT';
const IDENTITY_SESSION_ID = '123e4567-e89b-42d3-a456-426614174000';

final class BridgeRecordingSessionHandler implements SessionHandlerInterface
{
    /** @var array<string, string> */
    public array $payloads = [];

    /** @var list<string> */
    public array $destroyed = [];

    public function open(string $path, string $name): bool
    {
        return true;
    }

    public function close(): bool
    {
        return true;
    }

    public function read(string $id): string|false
    {
        return $this->payloads[$id] ?? '';
    }

    public function write(string $id, string $data): bool
    {
        $this->payloads[$id] = $data;

        return true;
    }

    public function destroy(string $id): bool
    {
        $this->destroyed[] = $id;
        unset($this->payloads[$id]);

        return true;
    }

    public function gc(int $max_lifetime): int|false
    {
        return 0;
    }
}

beforeEach(function () {
    foreach (['admins', 'teachers', 'students'] as $table) {
        Schema::create($table, function (Blueprint $blueprint) {
            $blueprint->unsignedBigInteger('id')->primary();
            $blueprint->string('name');
            $blueprint->string('code')->unique();
            $blueprint->string('user_name')->unique();
            $blueprint->string('password');
            $blueprint->boolean('active')->default(true);
            $blueprint->softDeletes();
            $blueprint->rememberToken();
        });
    }
});

function bridgeRequest(array $input = []): Request
{
    $request = Request::create('/identity-test', 'POST', $input);
    $session = new Store('identity-test', new ArraySessionHandler(120));
    $session->start();
    $request->setLaravelSession($session);

    return $request;
}

function bridgeDate(int $offsetSeconds): string
{
    return (new DateTimeImmutable("{$offsetSeconds} seconds", new DateTimeZone('UTC')))
        ->format('Y-m-d\TH:i:s').'.000Z';
}

function bridgePrincipal(IdentityType $type, string $id = '1'): array
{
    return ['type' => $type->value, 'id' => $id];
}

function bridgeLoginPayload(IdentityType $type, string $id = '1', ?string $confirmedAt = null, ?string $expiresAt = null): array
{
    return [
        'token' => IDENTITY_TOKEN,
        'tokenType' => 'Bearer',
        'principal' => bridgePrincipal($type, $id),
        'expiresAt' => $expiresAt ?? bridgeDate(3600),
        'confirmedAt' => $confirmedAt,
    ];
}

function bridgeMePayload(IdentityType $type, string $id = '1', ?string $confirmedAt = null, ?string $expiresAt = null): array
{
    return [
        'principal' => bridgePrincipal($type, $id),
        'session' => [
            'id' => IDENTITY_SESSION_ID,
            'issuedAt' => bridgeDate(-60),
            'expiresAt' => $expiresAt ?? bridgeDate(3600),
            'confirmedAt' => $confirmedAt,
        ],
    ];
}

function bridgeJson(array $payload, int $status = 200)
{
    return Http::response($payload, $status, ['Content-Type' => 'application/json; charset=utf-8']);
}

function bridgeGateway(): NestIdentityGateway
{
    return new NestIdentityGateway(
        new NestTokenStore(app(Encrypter::class)),
        new NestResponseDecoder,
        new LocalIdentityProfileResolver,
        IDENTITY_BASE_URL,
        500,
        2000,
    );
}

function bridgeInsertProfile(IdentityType $type, string $id = '1', bool $active = true): void
{
    DB::table($type->value.'s')->insert([
        'id' => $id,
        'name' => ucfirst($type->value),
        'code' => strtoupper($type->value).$id,
        'user_name' => $type->value.$id,
        'password' => 'not-used-by-the-nest-bridge',
        'active' => $active,
        'deleted_at' => null,
        'remember_token' => null,
    ]);
}

function bridgeSession(IdentityType $type, ?DateTimeImmutable $confirmedAt = null): IdentitySession
{
    $now = new DateTimeImmutable('now', new DateTimeZone('UTC'));

    return new IdentitySession(
        IDENTITY_SESSION_ID,
        new IdentityPrincipal($type, '1'),
        $now->modify('-1 minute'),
        $now->modify('+1 hour'),
        $confirmedAt,
    );
}

it('uses Nest as the credential authority for every legacy principal type', function (IdentityType $type) {
    bridgeInsertProfile($type);
    $confirmedAt = bridgeDate(-5);
    Http::fakeSequence()
        ->push(bridgeLoginPayload($type, '1', $confirmedAt, bridgeDate(3600)), 201, ['Content-Type' => 'application/json'])
        ->push(bridgeMePayload($type, '1', $confirmedAt, bridgeDate(3500)), 200, ['Content-Type' => 'application/json']);

    $request = bridgeRequest(['code' => 'operator', 'password' => 'secret', 'remember' => true]);
    $result = bridgeGateway()->login($request);

    expect($result->type)->toBe($type)
        ->and($result->mode)->toBe(IdentityMode::Nest)
        ->and($request->session()->get(NestTokenStore::SESSION_KEY))->toBeString()
        ->and($request->session()->get(NestTokenStore::SESSION_KEY))->not->toBe(IDENTITY_TOKEN)
        ->and(serialize($request->session()->all()))->not->toContain(IDENTITY_TOKEN)
        ->and($request->session()->has('auth.password_confirmed_at'))->toBeFalse();

    Http::assertSentCount(2);
    Http::assertSent(fn ($outgoing) => $outgoing->url() === IDENTITY_BASE_URL.'/auth/login'
        && $outgoing['identifier'] === 'operator'
        && $outgoing['password'] === 'secret'
        && $outgoing['remember'] === false
        && ! $outgoing->hasHeader('Authorization'));
    Http::assertSent(fn ($outgoing) => $outgoing->url() === IDENTITY_BASE_URL.'/auth/me'
        && $outgoing->hasHeader('Authorization', 'Bearer '.IDENTITY_TOKEN));
})->with([
    'admin' => IdentityType::Admin,
    'teacher' => IdentityType::Teacher,
    'student' => IdentityType::Student,
]);

it('destroys the pre-login session before persisting encrypted Nest state under a new ID', function () {
    bridgeInsertProfile(IdentityType::Admin);
    $handler = new BridgeRecordingSessionHandler;
    $oldId = str_repeat('a', 40);
    $session = new Store('identity-persistent-test', $handler, $oldId);
    $session->start();
    $session->put('pre_login_marker', 'old-session');
    $session->save();
    $request = Request::create('/identity-test', 'POST', ['code' => 'operator', 'password' => 'secret']);
    $request->setLaravelSession($session);
    Http::fakeSequence()
        ->push(bridgeLoginPayload(IdentityType::Admin), 201, ['Content-Type' => 'application/json'])
        ->push(bridgeMePayload(IdentityType::Admin, '1', null, bridgeDate(3500)), 200, ['Content-Type' => 'application/json']);

    bridgeGateway()->login($request);
    $newId = $session->getId();
    $ciphertext = $session->get(NestTokenStore::SESSION_KEY);
    $session->save();

    expect($newId)->not->toBe($oldId)
        ->and($handler->destroyed)->toContain($oldId)
        ->and($handler->payloads)->not->toHaveKey($oldId)
        ->and($handler->payloads)->toHaveKey($newId)
        ->and($ciphertext)->toBeString()
        ->and($ciphertext)->not->toBe(IDENTITY_TOKEN)
        ->and($handler->payloads[$newId])->toContain($ciphertext)
        ->and($handler->payloads[$newId])->not->toContain(IDENTITY_TOKEN);
});

it('returns generic authentication failure without persisting a token', function () {
    Http::fake([IDENTITY_BASE_URL.'/auth/login' => bridgeJson(['message' => 'database detail must not escape'], 401)]);
    $request = bridgeRequest(['code' => 'operator', 'password' => 'wrong']);

    expect(fn () => bridgeGateway()->login($request))->toThrow(IdentityAuthenticationFailed::class);
    expect($request->session()->has(NestTokenStore::SESSION_KEY))->toBeFalse();
    Http::assertSentCount(1);
});

it('turns connections and redirects into one controlled non-retried failure', function (Closure $fake) {
    Http::fake($fake());
    $request = bridgeRequest(['code' => 'operator', 'password' => 'secret']);

    expect(fn () => bridgeGateway()->login($request))
        ->toThrow(IdentityServiceUnavailable::class, 'Identity service unavailable.');
    expect($request->session()->has(NestTokenStore::SESSION_KEY))->toBeFalse();
    Http::assertSentCount(1);
})->with([
    'connection failure' => [fn () => Http::failedConnection('private upstream detail')],
    'redirect response' => [fn () => fn () => Http::response('', 302, ['Location' => 'http://example.invalid'])],
]);

it('renders service failures with a controlled public envelope', function () {
    Route::get('/_identity-service-unavailable', fn () => throw new IdentityServiceUnavailable);

    $this->getJson('/_identity-service-unavailable')
        ->assertStatus(503)
        ->assertExactJson(['message' => 'Service unavailable.'])
        ->assertDontSee('Identity service unavailable.');
});

it('fails closed on malformed or inconsistent Nest responses and compensates an issued token', function () {
    bridgeInsertProfile(IdentityType::Admin);
    $login = bridgeLoginPayload(IdentityType::Admin);
    $me = bridgeMePayload(IdentityType::Teacher);
    Http::fakeSequence()
        ->push($login, 201, ['Content-Type' => 'application/json'])
        ->push($me, 200, ['Content-Type' => 'application/json'])
        ->push('', 204);
    $request = bridgeRequest(['code' => 'operator', 'password' => 'secret']);

    expect(fn () => bridgeGateway()->login($request))->toThrow(IdentityProtocolException::class);
    expect($request->session()->has(NestTokenStore::SESSION_KEY))->toBeFalse();
    Http::assertSentCount(3);
    Http::assertSent(fn ($outgoing) => $outgoing->url() === IDENTITY_BASE_URL.'/auth/logout'
        && $outgoing->hasHeader('Authorization', 'Bearer '.IDENTITY_TOKEN));
});

it('rejects noncanonical IDs, future timestamps, extra fields, and non-JSON contracts', function (Closure $payload, array $headers) {
    $response = new Illuminate\Http\Client\Response(new GuzzleHttp\Psr7\Response(
        200,
        $headers,
        json_encode($payload(), JSON_THROW_ON_ERROR),
    ));

    expect(fn () => (new NestResponseDecoder)->me($response))->toThrow(IdentityProtocolException::class);
})->with([
    'leading-zero ID' => [fn () => bridgeMePayload(IdentityType::Admin, '01'), ['Content-Type' => 'application/json']],
    'uint64 overflow' => [fn () => bridgeMePayload(IdentityType::Admin, '18446744073709551616'), ['Content-Type' => 'application/json']],
    'future issue time' => [function () {
        $payload = bridgeMePayload(IdentityType::Admin);
        $payload['session']['issuedAt'] = bridgeDate(30);

        return $payload;
    }, ['Content-Type' => 'application/json']],
    'extra field' => [function () {
        $payload = bridgeMePayload(IdentityType::Admin);
        $payload['debug'] = true;

        return $payload;
    }, ['Content-Type' => 'application/json']],
    'wrong content type' => [fn () => bridgeMePayload(IdentityType::Admin), ['Content-Type' => 'text/plain']],
]);

it('clears an unauthorized token but retains it through a transient service failure', function () {
    $store = new NestTokenStore(app(Encrypter::class));
    $unauthorizedRequest = bridgeRequest();
    $store->put($unauthorizedRequest, IDENTITY_TOKEN);
    Http::fakeSequence()
        ->push(['message' => 'unauthorized'], 401, ['Content-Type' => 'application/json'])
        ->push(['message' => 'unavailable'], 503, ['Content-Type' => 'application/json']);

    expect(bridgeGateway()->current($unauthorizedRequest))->toBeNull()
        ->and($store->get($unauthorizedRequest))->toBeNull();

    $unavailableRequest = bridgeRequest();
    $store->put($unavailableRequest, IDENTITY_TOKEN);
    expect(fn () => bridgeGateway()->current($unavailableRequest))->toThrow(IdentityServiceUnavailable::class);
    expect($store->get($unavailableRequest))->toBe(IDENTITY_TOKEN);
});

it('resolves an active local profile once and refuses type mismatches and local credential APIs', function () {
    bridgeInsertProfile(IdentityType::Admin);
    $request = bridgeRequest();
    (new NestTokenStore(app(Encrypter::class)))->put($request, IDENTITY_TOKEN);
    Http::fakeSequence()
        ->push(bridgeMePayload(IdentityType::Admin), 200, ['Content-Type' => 'application/json'])
        ->push(bridgeMePayload(IdentityType::Teacher), 200, ['Content-Type' => 'application/json']);
    $guard = new NestSessionGuard(IdentityType::Admin, bridgeGateway(), new LocalIdentityProfileResolver, $request);

    expect($guard->check())->toBeTrue()
        ->and($guard->id())->toBe(1)
        ->and($guard->user()?->user_name)->toBe('admin1')
        ->and($guard->identitySession()?->principal->type)->toBe(IdentityType::Admin);
    Http::assertSentCount(1);
    expect(fn () => $guard->validate(['password' => 'secret']))->toThrow(LogicException::class);
    expect(fn () => $guard->setUser($guard->user()))->toThrow(LogicException::class);

    $mismatchRequest = bridgeRequest();
    (new NestTokenStore(app(Encrypter::class)))->put($mismatchRequest, IDENTITY_TOKEN);
    $mismatch = new NestSessionGuard(IdentityType::Admin, bridgeGateway(), new LocalIdentityProfileResolver, $mismatchRequest);
    expect($mismatch->guest())->toBeTrue();
});

it('requires an active non-deleted Laravel authorization profile', function () {
    bridgeInsertProfile(IdentityType::Admin, '1', false);
    $request = bridgeRequest(['code' => 'operator', 'password' => 'secret']);
    Http::fakeSequence()
        ->push(bridgeLoginPayload(IdentityType::Admin), 201, ['Content-Type' => 'application/json'])
        ->push(bridgeMePayload(IdentityType::Admin), 200, ['Content-Type' => 'application/json'])
        ->push('', 204);

    expect(fn () => bridgeGateway()->login($request))->toThrow(IdentityAuthenticationFailed::class);
    expect($request->session()->has(NestTokenStore::SESSION_KEY))->toBeFalse();
    Http::assertSentCount(3);
});

it('uses the authoritative post-confirmation session and no Laravel confirmation timestamp', function () {
    bridgeInsertProfile(IdentityType::Admin);
    $confirmedAt = bridgeDate(-2);
    $confirmationResponse = str_replace('.000Z', '.987Z', $confirmedAt);
    $request = bridgeRequest();
    (new NestTokenStore(app(Encrypter::class)))->put($request, IDENTITY_TOKEN);
    Http::fakeSequence()
        ->push(['confirmedAt' => $confirmationResponse], 201, ['Content-Type' => 'application/json'])
        ->push(bridgeMePayload(IdentityType::Admin, '1', $confirmedAt), 200, ['Content-Type' => 'application/json']);

    $session = bridgeGateway()->confirmPassword($request, 'secret');

    expect($session->confirmedAt?->format('Y-m-d\TH:i:s.v\Z'))->toBe($confirmedAt)
        ->and($request->session()->has('auth.password_confirmed_at'))->toBeFalse();
    Http::assertSentCount(2);
    Http::assertSent(fn ($outgoing) => $outgoing->url() === IDENTITY_BASE_URL.'/auth/password/confirm'
        && $outgoing['password'] === 'secret'
        && $outgoing->hasHeader('Authorization', 'Bearer '.IDENTITY_TOKEN));
});

it('rejects null stale future or different-second confirmation state from authoritative me', function (Closure $confirmation, Closure $meConfirmation) {
    $request = bridgeRequest();
    (new NestTokenStore(app(Encrypter::class)))->put($request, IDENTITY_TOKEN);
    $confirmationValue = $confirmation();
    Http::fakeSequence()
        ->push(['confirmedAt' => $confirmationValue], 201, ['Content-Type' => 'application/json'])
        ->push(bridgeMePayload(IdentityType::Admin, '1', $meConfirmation()), 200, ['Content-Type' => 'application/json']);

    expect(fn () => bridgeGateway()->confirmPassword($request, 'secret'))
        ->toThrow(IdentityProtocolException::class);
    Http::assertSentCount(2);
})->with([
    'null' => [fn () => str_replace('.000Z', '.987Z', bridgeDate(-2)), fn () => null],
    'stale' => [fn () => str_replace('.000Z', '.987Z', bridgeDate(-10801)), fn () => bridgeDate(-10801)],
    'future' => [fn () => str_replace('.000Z', '.987Z', bridgeDate(-2)), fn () => bridgeDate(30)],
    'different second' => [fn () => str_replace('.000Z', '.987Z', bridgeDate(-2)), fn () => bridgeDate(-3)],
]);

it('checks Nest password-confirmation freshness without Laravel credential validation', function () {
    bridgeInsertProfile(IdentityType::Admin);
    config(['identity.mode' => 'nest', 'auth.defaults.guard' => 'admin', 'identity.nest.password_confirmation_ttl_seconds' => 10800]);
    $fresh = bridgeSession(IdentityType::Admin, new DateTimeImmutable('-10 seconds', new DateTimeZone('UTC')));
    $gateway = Mockery::mock(IdentityGateway::class);
    $gateway->shouldReceive('current')->once()->andReturn($fresh);
    $guard = new NestSessionGuard(IdentityType::Admin, $gateway, new LocalIdentityProfileResolver, bridgeRequest());
    $auth = Mockery::mock(AuthFactory::class);
    $auth->shouldReceive('guard')->once()->with('admin')->andReturn($guard);
    $middleware = new IdentityPasswordConfirmationMiddleware($auth, app(ResponseFactory::class), app(UrlGenerator::class));
    $request = bridgeRequest();

    $response = $middleware->handle($request, fn () => response('allowed'), null, null);
    expect($response->getContent())->toBe('allowed');

    $staleGateway = Mockery::mock(IdentityGateway::class);
    $staleGateway->shouldReceive('current')->once()->andReturn(
        bridgeSession(IdentityType::Admin, new DateTimeImmutable('-10801 seconds', new DateTimeZone('UTC')))
    );
    $staleGuard = new NestSessionGuard(IdentityType::Admin, $staleGateway, new LocalIdentityProfileResolver, bridgeRequest());
    $staleAuth = Mockery::mock(AuthFactory::class);
    $staleAuth->shouldReceive('guard')->once()->with('admin')->andReturn($staleGuard);
    $staleMiddleware = new IdentityPasswordConfirmationMiddleware($staleAuth, app(ResponseFactory::class), app(UrlGenerator::class));
    $jsonRequest = bridgeRequest();
    $jsonRequest->headers->set('Accept', 'application/json');

    $locked = $staleMiddleware->handle($jsonRequest, fn () => response('must-not-run'), null, null);
    expect($locked->getStatusCode())->toBe(423)
        ->and($locked->getData(true))->toBe(['message' => 'Password confirmation required.']);
});

it('always removes the local token on logout and controller session cleanup survives upstream failure', function () {
    $request = bridgeRequest();
    $store = new NestTokenStore(app(Encrypter::class));
    $store->put($request, IDENTITY_TOKEN);
    Http::fakeSequence()->push(['message' => 'failure'], 500, ['Content-Type' => 'application/json']);

    expect(fn () => bridgeGateway()->logout($request))->toThrow(IdentityServiceUnavailable::class);
    expect($store->get($request))->toBeNull();

    $controllerRequest = bridgeRequest();
    $controllerRequest->session()->put('sensitive', 'value');
    $oldId = $controllerRequest->session()->getId();
    $gateway = Mockery::mock(IdentityGateway::class);
    $gateway->shouldReceive('logout')->once()->andThrow(new IdentityServiceUnavailable);

    expect(fn () => (new AuthenticatedSessionController)->destroy($controllerRequest, $gateway))
        ->toThrow(IdentityServiceUnavailable::class);
    expect($controllerRequest->session()->has('sensitive'))->toBeFalse()
        ->and($controllerRequest->session()->getId())->not->toBe($oldId)
        ->and($controllerRequest->session()->token())->toBeString();
});

it('keeps legacy as the default and excludes bridge secrets and unsafe credential paths', function () {
    expect(config('identity.mode'))->toBe('legacy')
        ->and(config('auth.guards.admin.driver'))->toBe('session')
        ->and(config('auth.guards.teacher.driver'))->toBe('session')
        ->and(config('auth.guards.student.driver'))->toBe('session')
        ->and(config('auth.guards.admin.provider'))->toBe('admins')
        ->and(config('auth.guards.teacher.provider'))->toBe('teachers')
        ->and(config('auth.guards.student.provider'))->toBe('students');

    $root = dirname(__DIR__, 2);
    $bridgeSources = implode("\n", array_map('file_get_contents', [
        $root.'/app/Identity/NestIdentityGateway.php',
        $root.'/app/Auth/NestSessionGuard.php',
        $root.'/Modules/AdminRoleAuthModule/app/Http/Controllers/Auth/AuthenticatedSessionController.php',
        $root.'/Modules/AdminRoleAuthModule/app/Http/Controllers/Auth/ConfirmablePasswordController.php',
    ]));
    expect($bridgeSources)->not->toContain('Auth::attempt(')
        ->not->toContain('->validate(')
        ->not->toContain('loginUsingId')
        ->not->toContain('RateLimiter::hit');
    expect(file_get_contents($root.'/.env.example'))->not->toContain('VITE_API_MODE');
    expect(file_get_contents($root.'/Modules/AdminRoleAuthModule/resources/views/auth/login.blade.php'))
        ->toContain("config('identity.mode') === 'legacy'");
    foreach (['admin', 'teacher', 'student'] as $routes) {
        expect(file_get_contents($root.'/routes/'.$routes.'.php'))->not->toContain("'password.confirm:");
    }
});
