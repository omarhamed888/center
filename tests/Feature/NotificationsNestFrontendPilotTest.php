<?php

use App\Http\Controllers\Admin\NotificationController;
use App\Identity\NestTokenStore;
use App\NestApi\NestAdminApiClient;
use App\NestApi\NestStudentNotifications;
use Illuminate\Contracts\Encryption\Encrypter;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Http;

const NOTIF_NEST_BASE = 'http://127.0.0.1:3001/api/v1';
const NOTIF_NEST_TOKEN = 'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA';

function notifSessionRequest(string $method, string $uri): Request
{
    $request = Request::create($uri, $method);
    $request->setLaravelSession(app('session.store'));
    $request->session()->start();
    (new NestTokenStore(app(Encrypter::class)))->put($request, NOTIF_NEST_TOKEN);

    return $request;
}

function enableIntegrationsNestMode(): void
{
    config([
        'identity.mode' => 'nest',
        'identity.nest.runtime_integrations_enabled' => true,
    ]);
    app()->singleton(NestAdminApiClient::class, fn () => new NestAdminApiClient(
        new NestTokenStore(app(Encrypter::class)),
        NOTIF_NEST_BASE,
        500,
        2000,
    ));
    Auth::shouldUse('student');
}

it('lists unseen notifications from Nest when integrations runtime is enabled', function () {
    enableIntegrationsNestMode();

    Http::fake([
        NOTIF_NEST_BASE.'/integrations/notifications*' => Http::response([
            'data' => [[
                'id' => '42',
                'student_id' => '7',
                'message' => 'Grade updated',
                'seen' => false,
                'created_at' => '2026-08-03T12:00:00Z',
            ]],
            'totals' => ['unread_count' => 1],
        ], 200, ['Content-Type' => 'application/json; charset=utf-8']),
    ]);

    $rows = (new NestStudentNotifications)->unseen(notifSessionRequest('GET', '/header'));

    expect($rows)->toHaveCount(1);
    expect($rows->first()->id)->toBe('42');
    expect($rows->first()->message)->toBe('Grade updated');
    expect($rows->first()->created_at)->not->toBeNull();
    Http::assertSentCount(1);
});

it('marks notification seen through Nest when integrations runtime is enabled', function () {
    enableIntegrationsNestMode();

    Http::fake([
        NOTIF_NEST_BASE.'/integrations/notifications/42/mark-as-seen' => Http::response(
            ['success' => true],
            200,
            ['Content-Type' => 'application/json; charset=utf-8'],
        ),
    ]);

    $response = (new NotificationController)->markAsSeen(
        notifSessionRequest('POST', '/notifications/mark-as-seen/42'),
        '42',
    );

    expect($response->getStatusCode())->toBe(200);
    expect($response->getData(true)['success'])->toBeTrue();
    Http::assertSentCount(1);
});

it('does not call Nest notifications when integrations runtime flag is off', function () {
    config([
        'identity.mode' => 'nest',
        'identity.nest.runtime_integrations_enabled' => false,
    ]);
    Http::fake();
    Auth::shouldUse('student');

    $rows = (new NestStudentNotifications)->unseen(Request::create('/header', 'GET'));
    expect($rows)->toHaveCount(0);
    Http::assertNothingSent();
});
