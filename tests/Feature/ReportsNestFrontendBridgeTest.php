<?php

use App\Identity\NestTokenStore;
use App\NestApi\NestAdminApiClient;
use App\NestApi\NestReportsAdminBridge;
use Illuminate\Contracts\Encryption\Encrypter;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Http;
use Symfony\Component\HttpKernel\Exception\HttpException;

const REPORTS_NEST_BASE = 'http://127.0.0.1:3001/api/v1';
const REPORTS_NEST_TOKEN = 'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA';

final class ReportsBridgeHarness
{
    use NestReportsAdminBridge;

    public function track(Request $request, array $query = []): array
    {
        return $this->nestTrackFinancialsReport($request, $query);
    }

    public function payments(Request $request, array $query = []): array
    {
        return $this->nestStudentsPaymentsReport($request, $query);
    }

    public function attendance(Request $request, array $query = []): array
    {
        return $this->nestAttendanceAbsenceReport($request, $query);
    }

    public function enabled(): bool
    {
        return $this->nestReportsEnabled();
    }
}

function reportsSessionRequest(): Request
{
    $request = Request::create('/reports', 'GET');
    $request->setLaravelSession(app('session.store'));
    $request->session()->start();
    (new NestTokenStore(app(Encrypter::class)))->put($request, REPORTS_NEST_TOKEN);

    return $request;
}

function enableReportsNestMode(): void
{
    config([
        'identity.mode' => 'nest',
        'identity.nest.runtime_reports_enabled' => true,
    ]);
    app()->singleton(NestAdminApiClient::class, fn () => new NestAdminApiClient(
        new NestTokenStore(app(Encrypter::class)),
        REPORTS_NEST_BASE,
        500,
        2000,
    ));
}

it('fetches track-financials students-payments and attendance-absence Nest JSON when reports runtime is enabled', function () {
    enableReportsNestMode();

    Http::fake([
        REPORTS_NEST_BASE.'/reports/track-financials*' => Http::response([
            'filters' => ['page' => 1],
            'data' => [['id' => '1', 'event' => 'created']],
            'meta' => ['total' => 1, 'page' => 1, 'per_page' => 15, 'last_page' => 1],
            'totals' => ['count' => 1],
        ], 200, ['Content-Type' => 'application/json; charset=utf-8']),
        REPORTS_NEST_BASE.'/reports/students-payments*' => Http::response([
            'filters' => [],
            'data' => [['id' => '2', 'student_name' => 'S1']],
            'meta' => ['total' => 1, 'page' => 1, 'per_page' => 10, 'last_page' => 1],
            'totals' => ['count' => 1, 'amount' => 100, 'discounted' => 0, 'paid' => 50, 'remain' => 50],
        ], 200, ['Content-Type' => 'application/json; charset=utf-8']),
        REPORTS_NEST_BASE.'/reports/attendance-absence*' => Http::response([
            'filters' => [],
            'data' => [['id' => '3', 'attendance_status' => 'present']],
            'meta' => ['total' => 1, 'page' => 1, 'per_page' => 10, 'last_page' => 1],
            'totals' => ['count' => 1, 'present_count' => 1, 'absent_count' => 0],
        ], 200, ['Content-Type' => 'application/json; charset=utf-8']),
    ]);

    $harness = new ReportsBridgeHarness;
    $request = reportsSessionRequest();

    expect($harness->enabled())->toBeTrue();
    expect($harness->track($request, ['start_date' => '2026-08-01', 'end_date' => '2026-08-31'])['data'][0]['event'])->toBe('created');
    expect($harness->payments($request, ['group_id' => '1'])['data'][0]['student_name'])->toBe('S1');
    expect($harness->attendance($request, ['attendance_status' => 'present'])['totals']['present_count'])->toBe(1);
    Http::assertSentCount(3);
});

it('does not call Nest report endpoints when reports runtime flag is off', function () {
    config([
        'identity.mode' => 'nest',
        'identity.nest.runtime_reports_enabled' => false,
    ]);
    Http::fake();

    $harness = new ReportsBridgeHarness;
    expect($harness->enabled())->toBeFalse();

    try {
        $harness->track(reportsSessionRequest(), []);
        expect(false)->toBeTrue();
    } catch (HttpException $e) {
        expect($e->getStatusCode())->toBe(503);
    }

    Http::assertNothingSent();
});
