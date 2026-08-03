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

    public function dailyFollowUp(Request $request, array $query = []): array
    {
        return $this->nestDailyFollowUpReport($request, $query);
    }

    public function studentsGrades(Request $request, array $query = []): array
    {
        return $this->nestStudentsGradesReport($request, $query);
    }

    public function schedules(Request $request, array $query = []): array
    {
        return $this->nestSchedulesReport($request, $query);
    }

    public function fullReport(Request $request, array $query = []): array
    {
        return $this->nestFullReport($request, $query);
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

it('maps Nest track-financials JSON into Livewire-shaped audit objects', function () {
    enableReportsNestMode();

    Http::fake([
        REPORTS_NEST_BASE.'/reports/track-financials*' => Http::response([
            'filters' => ['page' => 1, 'per_page' => 15],
            'types' => [
                'App\\Models\\Finance' => 'Finances',
            ],
            'data' => [[
                'id' => '9',
                'event' => 'updated',
                'auditable_type' => 'App\\Models\\Finance',
                'admin_name' => 'Admin',
                'custom_name' => 'Expense',
                'old_values' => ['value' => 10],
                'new_values' => ['value' => 20],
                'old_status' => '',
                'new_status' => '',
                'replacable_fields' => ['expenses_type_id'],
                'created_at' => '2026-08-03T10:00:00Z',
            ]],
            'meta' => ['total' => 1, 'page' => 1, 'per_page' => 15, 'last_page' => 1],
            'totals' => ['count' => 1],
        ], 200, ['Content-Type' => 'application/json; charset=utf-8']),
    ]);

    $component = new \App\Livewire\Admin\Reports\TrackFinancialsReport;
    $component->start_date = '2026-08-01';
    $component->end_date = '2026-08-31';
    app()->instance('request', reportsSessionRequest());

    $method = new ReflectionMethod($component, 'loadNestRecords');
    $method->setAccessible(true);
    $paginator = $method->invoke($component);

    expect($paginator)->toBeInstanceOf(\Illuminate\Pagination\LengthAwarePaginator::class);
    expect($paginator->total())->toBe(1);
    expect($paginator->items()[0]->admin_name)->toBe('Admin');
    expect($paginator->items()[0]->replacable_fields)->toBe(['expenses_type_id']);
});

it('maps Nest students-payments and attendance-absence JSON for Livewire tables', function () {
    enableReportsNestMode();

    Http::fake([
        REPORTS_NEST_BASE.'/reports/students-payments*' => Http::response([
            'data' => [[
                'id' => '1',
                'student_id' => '2',
                'student_name' => 'Sara',
                'student_code' => 'S2',
                'billing_month_name' => 'August',
                'payment_date' => '2026-08-02',
                'payment_status_id' => '3',
                'payment_status_name' => 'Paid',
                'payment_status_color' => '#00ff00',
                'amount' => 100,
                'discounted' => 0,
                'paid' => 100,
                'remain' => 0,
            ]],
            'meta' => ['total' => 1, 'page' => 1, 'per_page' => 10, 'last_page' => 1],
            'totals' => ['count' => 1],
        ], 200, ['Content-Type' => 'application/json; charset=utf-8']),
        REPORTS_NEST_BASE.'/reports/attendance-absence*' => Http::response([
            'data' => [[
                'id' => '5',
                'student_id' => '2',
                'student_name' => 'Sara',
                'active' => true,
                'attendance_status' => 'present',
                'session_date' => '2026-08-02T09:00:00Z',
                'teacher_name' => 'T1',
                'subject_name' => 'Math',
            ]],
            'meta' => ['total' => 1, 'page' => 1, 'per_page' => 10, 'last_page' => 1],
            'totals' => ['count' => 1, 'present_count' => 1, 'absent_count' => 0],
        ], 200, ['Content-Type' => 'application/json; charset=utf-8']),
    ]);

    app()->instance('request', reportsSessionRequest());

    $payments = new \App\Livewire\Admin\Reports\StudentsPaymentsReport;
    $payMethod = new ReflectionMethod($payments, 'loadNestStudentPayments');
    $payMethod->setAccessible(true);
    $payPage = $payMethod->invoke($payments);
    expect($payPage->items()[0]->student->name)->toBe('Sara');
    expect($payPage->items()[0]->payment_status->color)->toBe('#00ff00');

    $attendance = new \App\Livewire\Admin\Reports\AttendanceAbsenceReport;
    $attMethod = new ReflectionMethod($attendance, 'loadNestAttendanceRecords');
    $attMethod->setAccessible(true);
    $attPage = $attMethod->invoke($attendance);
    expect($attPage->items()[0]->session->teacher->name)->toBe('T1');
    expect($attPage->items()[0]->active)->toBe(1);
});

it('maps Nest daily-follow-up students-grades schedules and full-report JSON for Livewire tables', function () {
    enableReportsNestMode();

    Http::fake([
        REPORTS_NEST_BASE.'/reports/daily-follow-up*' => Http::response([
            'data' => [[
                'id' => '1',
                'student_id' => '2',
                'student_name' => 'Sara',
                'session_date' => '2026-08-02 09:00',
                'teacher_name' => 'T1',
                'subject_name' => 'Math',
                'homework_status_name' => 'Done',
                'student_behavior_name' => 'Good',
                'daily_study_name' => 'Complete',
            ]],
            'meta' => ['total' => 1, 'page' => 1, 'per_page' => 10, 'last_page' => 1],
            'totals' => ['count' => 1],
        ], 200, ['Content-Type' => 'application/json; charset=utf-8']),
        REPORTS_NEST_BASE.'/reports/students-grades*' => Http::response([
            'data' => [[
                'id' => '3',
                'student_id' => '2',
                'student_name' => 'Sara',
                'exam_name' => 'Midterm',
                'exam_date' => '2026-08-01',
                'teacher_name' => 'T1',
                'subject_name' => 'Math',
                'group_name' => 'G1',
                'attend' => true,
                'grade_value' => 90,
                'grade_name' => 'A',
                'grade_color' => '#00aa00',
            ]],
            'meta' => ['total' => 1, 'page' => 1, 'per_page' => 10, 'last_page' => 1],
            'totals' => ['count' => 1],
        ], 200, ['Content-Type' => 'application/json; charset=utf-8']),
        REPORTS_NEST_BASE.'/reports/schedules*' => Http::response([
            'data' => [[
                'id' => '4',
                'group_name' => 'G1',
                'classroom_name' => 'C1',
                'subject_name' => 'Math',
                'day_of_week' => 1,
                'start_time' => '09:00',
                'end_time' => '10:00',
            ]],
            'meta' => ['total' => 1, 'page' => 1, 'per_page' => 10, 'last_page' => 1],
            'totals' => ['count' => 1],
        ], 200, ['Content-Type' => 'application/json; charset=utf-8']),
        REPORTS_NEST_BASE.'/reports/full-report*' => Http::response([
            'sessions' => [
                'data' => [[
                    'student_id' => '2',
                    'student_name' => 'Sara',
                    'session_date' => '2026-08-02 09:00',
                    'teacher_name' => 'T1',
                    'subject_name' => 'Math',
                    'attendance_active' => true,
                    'homework_status_name' => 'Done',
                    'student_behavior_name' => 'Good',
                    'daily_study_name' => 'Complete',
                ]],
                'meta' => ['total' => 1, 'page' => 1, 'per_page' => 10, 'last_page' => 1],
                'totals' => ['count' => 1],
            ],
            'grades' => [
                'data' => [[
                    'id' => '5',
                    'student_id' => '2',
                    'student_name' => 'Sara',
                    'exam_name' => 'Midterm',
                    'exam_date' => '2026-08-01',
                    'teacher_name' => 'T1',
                    'subject_name' => 'Math',
                    'grade_value' => 90,
                    'grade_name' => 'A',
                    'grade_color' => '#00aa00',
                ]],
                'meta' => ['total' => 1, 'page' => 1, 'per_page' => 10, 'last_page' => 1],
                'totals' => ['count' => 1],
            ],
        ], 200, ['Content-Type' => 'application/json; charset=utf-8']),
    ]);

    app()->instance('request', reportsSessionRequest());

    $harness = new ReportsBridgeHarness;
    $request = reportsSessionRequest();
    expect($harness->dailyFollowUp($request, ['group_id' => '1'])['data'][0]['homework_status_name'])->toBe('Done');
    expect($harness->studentsGrades($request, ['group_id' => '1'])['data'][0]['grade_value'])->toBe(90);
    expect($harness->schedules($request, ['group_id' => '1'])['data'][0]['day_of_week'])->toBe(1);
    expect($harness->fullReport($request, ['group_id' => '1'])['sessions']['data'][0]['student_name'])->toBe('Sara');

    $daily = new \App\Livewire\Admin\Reports\DailyFollowUpReport;
    $dailyMethod = new ReflectionMethod($daily, 'loadNestDailyFollowUpRecords');
    $dailyMethod->setAccessible(true);
    $dailyPage = $dailyMethod->invoke($daily);
    expect($dailyPage->items()[0]->student->name)->toBe('Sara')
        ->and($dailyPage->items()[0]->homeworkStatus->name)->toBe('Done')
        ->and($dailyPage->items()[0]->groupSession->teacher->name)->toBe('T1');

    $grades = new \App\Livewire\Admin\Reports\StudentsGradesReport;
    $grades->selectedAcademicYearId = '1';
    $grades->selectedGroupId = '1';
    $gradesMethod = new ReflectionMethod($grades, 'loadNestGradesRecords');
    $gradesMethod->setAccessible(true);
    $gradesPage = $gradesMethod->invoke($grades);
    expect($gradesPage->items()[0]->student->name)->toBe('Sara')
        ->and($gradesPage->items()[0]->grade_name)->toBe('A')
        ->and($gradesPage->items()[0]->exam_grade->exam_enrollment->name)->toBe('Midterm');

    $schedules = new \App\Livewire\Admin\Reports\SchedulesReport;
    $schedules->selectedAcademicYearId = '1';
    $schedules->selectedGroupId = '1';
    $schedulesMethod = new ReflectionMethod($schedules, 'loadNestSchedulesPage');
    $schedulesMethod->setAccessible(true);
    $schedulesPage = $schedulesMethod->invoke($schedules);
    expect($schedulesPage->items()[0]->group->name)->toBe('G1')
        ->and($schedulesPage->items()[0]->subject->name)->toBe('Math')
        ->and($schedulesPage->items()[0]->day_of_week)->toBe(1);

    $full = new \App\Livewire\Admin\Reports\FullReport;
    $full->selectedAcademicYearId = '1';
    $full->selectedGroupId = '1';
    $sessionsMethod = new ReflectionMethod($full, 'loadNestFullSessions');
    $sessionsMethod->setAccessible(true);
    $sessionsPage = $sessionsMethod->invoke($full);
    expect($sessionsPage->items()[0]['student']->name)->toBe('Sara')
        ->and($sessionsPage->items()[0]['attendance']->active)->toBe(1)
        ->and($sessionsPage->items()[0]['daily_follow_up']->homeworkStatus->name)->toBe('Done');

    $fullGradesMethod = new ReflectionMethod($full, 'loadNestFullGrades');
    $fullGradesMethod->setAccessible(true);
    $fullGradesPage = $fullGradesMethod->invoke($full);
    expect($fullGradesPage->items()[0]->grade_value)->toBe(90)
        ->and($fullGradesPage->items()[0]->exam_grade->exam_enrollment->name)->toBe('Midterm');
});
