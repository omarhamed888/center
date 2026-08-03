<?php

use App\Authorization\Exceptions\NestAuthorizationSessionRejected;
use App\Authorization\NestAuthorizationGateway;
use App\Authorization\NestAuthorizationResponseDecoder;
use App\Http\Middleware\TrackFinancialsAuthorizationMiddleware;
use App\Identity\Exceptions\IdentityServiceUnavailable;
use App\Identity\NestTokenStore;
use Illuminate\Contracts\Container\Container;
use Illuminate\Contracts\Encryption\Encrypter;
use Illuminate\Http\Request;
use Illuminate\Session\ArraySessionHandler;
use Illuminate\Session\Store;
use Illuminate\Support\Facades\Http;
use Spatie\Permission\Middleware\PermissionMiddleware;

const TRACK_AUTHORIZATION_BASE_URL = 'http://127.0.0.1:3001/api/v1';
const TRACK_AUTHORIZATION_TOKEN = 'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA';

function trackAuthorizationRequest(): Request
{
    $request = Request::create('/reports/track-financials', 'GET');
    $session = new Store('track-authorization-test', new ArraySessionHandler(120));
    $session->start();
    $request->setLaravelSession($session);
    (new NestTokenStore(app(Encrypter::class)))->put($request, TRACK_AUTHORIZATION_TOKEN);

    return $request;
}

function trackAuthorizationGateway(): NestAuthorizationGateway
{
    return new NestAuthorizationGateway(
        new NestTokenStore(app(Encrypter::class)),
        new NestAuthorizationResponseDecoder,
        TRACK_AUTHORIZATION_BASE_URL,
        500,
        2000,
    );
}

it('sends one fixed authorization request without a caller supplied principal', function () {
    Http::fake([
        TRACK_AUTHORIZATION_BASE_URL.'/authorization/check' => Http::response(
            ['allowed' => true],
            200,
            ['Content-Type' => 'application/json; charset=utf-8'],
        ),
    ]);
    $request = trackAuthorizationRequest();

    expect(trackAuthorizationGateway()->checkTrackFinancials($request))->toBeTrue();
    Http::assertSentCount(1);
    Http::assertSent(fn ($sent) => $sent->method() === 'POST'
        && $sent->url() === TRACK_AUTHORIZATION_BASE_URL.'/authorization/check'
        && $sent->data() === [
            'resourceKey' => 'reports.track-financials',
            'actionKey' => 'view',
        ]
        && $sent->hasHeader('Authorization', 'Bearer '.TRACK_AUTHORIZATION_TOKEN));
});

it('keeps the token on an authoritative deny', function () {
    Http::fakeSequence()->push(['allowed' => false], 403, ['Content-Type' => 'application/json']);
    $request = trackAuthorizationRequest();

    expect(trackAuthorizationGateway()->checkTrackFinancials($request))->toBeFalse()
        ->and((new NestTokenStore(app(Encrypter::class)))->get($request))->toBe(TRACK_AUTHORIZATION_TOKEN);
});

it('clears the token only after an authoritative upstream 401', function () {
    Http::fakeSequence()->push(['message' => 'Authentication required.'], 401, ['Content-Type' => 'application/json']);
    $request = trackAuthorizationRequest();

    expect(fn () => trackAuthorizationGateway()->checkTrackFinancials($request))
        ->toThrow(NestAuthorizationSessionRejected::class);
    expect((new NestTokenStore(app(Encrypter::class)))->get($request))->toBeNull();
});

it('fails closed and retains the token on transient or malformed responses', function (mixed $body, int $status, string $contentType) {
    Http::fakeSequence()->push($body, $status, ['Content-Type' => $contentType]);
    $request = trackAuthorizationRequest();

    expect(fn () => trackAuthorizationGateway()->checkTrackFinancials($request))
        ->toThrow(IdentityServiceUnavailable::class);
    expect((new NestTokenStore(app(Encrypter::class)))->get($request))->toBe(TRACK_AUTHORIZATION_TOKEN);
    Http::assertSentCount(1);
})->with([
    'service unavailable' => [['message' => 'unavailable'], 503, 'application/json'],
    'wrong allow value' => [['allowed' => false], 200, 'application/json'],
    'extra response key' => [['allowed' => true, 'principal' => ['id' => '9']], 200, 'application/json'],
    'wrong content type' => ['{"allowed":true}', 200, 'text/html'],
    'redirect' => [[], 302, 'text/html'],
]);

it('delegates to real Spatie middleware without resolving the Nest gateway when disabled', function (string $mode, bool $enabled) {
    config(['identity.mode' => $mode, 'identity.nest.runtime_authorization_enabled' => $enabled]);
    $request = trackAuthorizationRequest();
    $legacy = Mockery::mock(PermissionMiddleware::class);
    $legacy->shouldReceive('handle')
        ->once()
        ->with($request, Mockery::type(Closure::class), 'View Track Financials Report')
        ->andReturn(response('legacy-authorized', 200));
    $container = Mockery::mock(Container::class);
    $container->shouldNotReceive('make');
    $middleware = new TrackFinancialsAuthorizationMiddleware($legacy, $container);

    $response = $middleware->handle($request, fn () => response('controller', 200));

    expect($response->getContent())->toBe('legacy-authorized');
    Http::assertNothingSent();
})->with([
    'legacy ignores enabled flag' => ['legacy', true],
    'Nest rollback flag disabled' => ['nest', false],
]);
