<?php

use App\Http\Controllers\Admin\FinancialManagement\ExpensesController;
use App\Http\Controllers\Admin\FinancialManagement\GroupTransactionController;
use App\Http\Controllers\Admin\FinancialManagement\StudentTransactionController;
use App\Http\Controllers\Admin\FinancialManagement\TeacherGroupTransactionController;
use App\Http\Requests\FinancialManagement\ExpensesRequest;
use App\Http\Requests\FinancialManagement\GroupTransactionRequest;
use App\Http\Requests\FinancialManagement\StudentTransactionRequest;
use App\Http\Requests\FinancialManagement\TeacherGroupTransactionRequest;
use App\Identity\NestTokenStore;
use App\NestApi\NestAdminApiClient;
use App\RepositoryInterface\GroupTransactionInterface;
use App\RepositoryInterface\StudentTransactionInterface;
use App\RepositoryInterface\TeacherGroupTransactionInterface;
use Illuminate\Contracts\Encryption\Encrypter;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Validator;

const FIN_NEST_BASE = 'http://127.0.0.1:3001/api/v1';
const FIN_NEST_TOKEN = 'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA';

function finAjaxRequest(string $uri): Request
{
    $request = Request::create($uri, 'GET', [], [], [], [
        'HTTP_X-Requested-With' => 'XMLHttpRequest',
    ]);
    $request->headers->set('X-Requested-With', 'XMLHttpRequest');
    $request->setLaravelSession(app('session.store'));
    $request->session()->start();
    (new NestTokenStore(app(Encrypter::class)))->put($request, FIN_NEST_TOKEN);

    return $request;
}

function finSessionRequest(string $method, string $uri, array $data = []): Request
{
    $request = Request::create($uri, $method, $data);
    $request->setLaravelSession(app('session.store'));
    $request->session()->start();
    (new NestTokenStore(app(Encrypter::class)))->put($request, FIN_NEST_TOKEN);

    return $request;
}

function enableFinNestMode(): void
{
    config([
        'identity.mode' => 'nest',
        'identity.nest.runtime_financials_enabled' => true,
    ]);
    app()->singleton(NestAdminApiClient::class, fn () => new NestAdminApiClient(
        new NestTokenStore(app(Encrypter::class)),
        FIN_NEST_BASE,
        500,
        2000,
    ));
    Auth::shouldUse('admin');
}

function finForm(string $formClass, string $method, string $uri, array $data, array $rules)
{
    $base = finSessionRequest($method, $uri, $data);
    $form = $formClass::createFrom($base);
    $form->setContainer(app());
    $form->setRedirector(app('redirect'));
    $form->setValidator(Validator::make($data, $rules));

    return $form;
}

it('loads financial ajax lists from Nest when financials runtime is enabled', function () {
    enableFinNestMode();

    $studentRepo = Mockery::mock(StudentTransactionInterface::class);
    $studentRepo->shouldNotReceive('getAll');
    $groupRepo = Mockery::mock(GroupTransactionInterface::class);
    $groupRepo->shouldNotReceive('getAll');
    $teacherRepo = Mockery::mock(TeacherGroupTransactionInterface::class);
    $teacherRepo->shouldNotReceive('getAll');
    $finances = Mockery::mock();
    $finances->shouldNotReceive('getAll');
    app()->instance('financesCrudRepository', $finances);
    app()->instance('ExpensesTypeCrudRepository', Mockery::mock());

    Http::fake([
        FIN_NEST_BASE.'/financials/student-transactions' => Http::response([[
            'student_id' => '1',
            'group_id' => '2',
            'academic_year_id' => '3',
            'student_name' => 'S1',
            'group_name' => 'G1',
            'academic_year_name' => 'Y1',
            'total_amount' => 100,
            'total_discounted' => 0,
            'total_paid' => 50,
            'total_remain' => 50,
            'can_manage' => true,
        ]], 200, ['Content-Type' => 'application/json; charset=utf-8']),
        FIN_NEST_BASE.'/financials/group-transactions' => Http::response([[
            'id' => '10',
            'group_id' => '2',
            'billing_month' => '2026-08',
            'academic_year_id' => '3',
            'group_name' => 'G1',
            'academic_year_name' => 'Y1',
            'total_amount' => 200,
            'total_discounted' => 0,
            'total_paid' => 100,
            'total_remain' => 100,
            'can_manage' => true,
        ]], 200, ['Content-Type' => 'application/json; charset=utf-8']),
        FIN_NEST_BASE.'/financials/teacher-transactions' => Http::response([[
            'id' => '11',
            'billing_month' => '2026-08',
            'academic_year_id' => '3',
            'academic_year_name' => 'Y1',
            'total_amount' => 300,
            'total_discounted' => 10,
            'total_paid' => 290,
            'total_bonus' => 5,
            'total_total' => 295,
        ]], 200, ['Content-Type' => 'application/json; charset=utf-8']),
        FIN_NEST_BASE.'/financials/expenses' => Http::response([[
            'id' => '12',
            'expenses_type_id' => '1',
            'expenses_type_name' => 'Rent',
            'value' => 500,
            'finance_date' => '2026-08-01',
        ]], 200, ['Content-Type' => 'application/json; charset=utf-8']),
    ]);

    expect((new StudentTransactionController($studentRepo))->index(finAjaxRequest('/student-transactions'))->getData(true)['data'][0]['student_name'])->toBe('S1');
    expect((new GroupTransactionController($groupRepo))->index(finAjaxRequest('/group-transactions'))->getData(true)['data'][0]['billing_month'])->toBe('2026-08');
    expect((new TeacherGroupTransactionController($teacherRepo))->index(finAjaxRequest('/teacher-transactions'))->getData(true)['data'][0]['total_bonus'])->toBe(5);
    expect((new ExpensesController)->index(finAjaxRequest('/expenses'))->getData(true)['data'][0]['value'])->toBe(500);
    Http::assertSentCount(4);
});

it('keeps student transactions on legacy repository with zero Nest calls when flags are off', function () {
    config([
        'identity.mode' => 'legacy',
        'identity.nest.runtime_financials_enabled' => false,
    ]);
    Auth::shouldUse('admin');

    $repo = Mockery::mock(StudentTransactionInterface::class);
    $repo->shouldReceive('getAll')->once()->andReturn(collect([
        (object) [
            'student_id' => 1,
            'group_id' => 2,
            'academic_year_id' => 3,
            'group_name' => 'G',
            'academic_year_name' => 'Y',
            'total_amount' => 1,
            'total_discounted' => 0,
            'total_paid' => 1,
            'total_remain' => 0,
            'student' => (object) ['name' => 'Legacy Student'],
        ],
    ]));
    Http::fake();

    $request = Request::create('/student-transactions', 'GET', [], [], [], [
        'HTTP_X-Requested-With' => 'XMLHttpRequest',
    ]);
    $request->headers->set('X-Requested-With', 'XMLHttpRequest');

    expect((new StudentTransactionController($repo))->index($request)->getData(true)['data'][0]['student_name'])->toBe('Legacy Student');
    Http::assertNothingSent();
});

it('mutates student group teacher transactions and expenses through Nest', function () {
    enableFinNestMode();

    $studentRepo = Mockery::mock(StudentTransactionInterface::class);
    $studentRepo->shouldNotReceive('create');
    $studentRepo->shouldNotReceive('update');
    $studentRepo->shouldNotReceive('delete');
    $groupRepo = Mockery::mock(GroupTransactionInterface::class);
    $groupRepo->shouldNotReceive('create');
    $groupRepo->shouldNotReceive('update');
    $groupRepo->shouldNotReceive('delete');
    $teacherRepo = Mockery::mock(TeacherGroupTransactionInterface::class);
    $teacherRepo->shouldNotReceive('create');
    $teacherRepo->shouldNotReceive('update');
    $teacherRepo->shouldNotReceive('delete');
    $finances = Mockery::mock();
    $finances->shouldNotReceive('create');
    $finances->shouldNotReceive('update');
    $finances->shouldNotReceive('delete');
    app()->instance('financesCrudRepository', $finances);
    app()->instance('ExpensesTypeCrudRepository', Mockery::mock());

    Http::fake([
        FIN_NEST_BASE.'/financials/student-transactions' => Http::response(
            ['group_id' => '2', 'student_id' => '1'],
            201,
            ['Content-Type' => 'application/json; charset=utf-8'],
        ),
        FIN_NEST_BASE.'/financials/student-transactions/2/1' => Http::response(['group_id' => '2'], 200, ['Content-Type' => 'application/json; charset=utf-8']),
        FIN_NEST_BASE.'/financials/student-transactions/2/1/3' => Http::response(null, 204),
        FIN_NEST_BASE.'/financials/group-transactions' => Http::response(
            ['id' => '10'],
            201,
            ['Content-Type' => 'application/json; charset=utf-8'],
        ),
        FIN_NEST_BASE.'/financials/group-transactions/10' => Http::sequence()
            ->push(['id' => '10'], 200, ['Content-Type' => 'application/json; charset=utf-8'])
            ->push(null, 204),
        FIN_NEST_BASE.'/financials/teacher-transactions' => Http::response(
            ['id' => '11'],
            201,
            ['Content-Type' => 'application/json; charset=utf-8'],
        ),
        FIN_NEST_BASE.'/financials/teacher-transactions/11' => Http::sequence()
            ->push(['id' => '11'], 200, ['Content-Type' => 'application/json; charset=utf-8'])
            ->push(null, 204),
        FIN_NEST_BASE.'/financials/expenses' => Http::response(
            ['id' => '12'],
            201,
            ['Content-Type' => 'application/json; charset=utf-8'],
        ),
        FIN_NEST_BASE.'/financials/expenses/12' => Http::sequence()
            ->push(['id' => '12'], 200, ['Content-Type' => 'application/json; charset=utf-8'])
            ->push(null, 204),
    ]);

    $studentCreate = [
        'group_id' => 2,
        'student_id' => 1,
        'academic_year_id' => 3,
        'amount' => 100,
        'paid' => ['2026-08' => 50],
        'remain' => ['2026-08' => 50],
        'payment_status_id' => ['2026-08' => 1],
        'discounted' => ['2026-08' => 0],
        'save' => 'close',
    ];
    $studentRules = [
        'group_id' => 'required',
        'student_id' => 'required',
        'academic_year_id' => 'required',
        'amount' => 'required',
        'paid' => 'required|array',
        'remain' => 'required|array',
        'payment_status_id' => 'required|array',
        'discounted' => 'required|array',
    ];
    $studentCtrl = new StudentTransactionController($studentRepo);
    expect($studentCtrl->store(finForm(StudentTransactionRequest::class, 'POST', '/st', $studentCreate, $studentRules))->isRedirect())->toBeTrue();
    expect($studentCtrl->update(finForm(StudentTransactionRequest::class, 'PUT', '/st', $studentCreate + [
        'transaction_id' => [99],
        'paid' => [40],
        'remain' => [60],
        'payment_status_id' => [1],
        'discounted' => [0],
    ], $studentRules + ['transaction_id' => 'required|array']), '2', '1')->isRedirect())->toBeTrue();
    expect($studentCtrl->destroy(finSessionRequest('DELETE', '/st/2/1/3'), '2', '1', '3')->isRedirect())->toBeTrue();

    $groupPayload = [
        'group_id' => 2,
        'billing_month' => '2026-08',
        'academic_year_id' => 3,
        'amount' => 100,
        'paid' => [1 => 50],
        'remain' => [1 => 50],
        'payment_status_id' => [1 => 1],
        'save' => 'close',
    ];
    $groupRules = [
        'group_id' => 'required',
        'billing_month' => 'required',
        'academic_year_id' => 'required',
        'amount' => 'required',
        'paid' => 'required|array',
        'remain' => 'required|array',
        'payment_status_id' => 'required|array',
    ];
    $groupCtrl = new GroupTransactionController($groupRepo);
    expect($groupCtrl->store(finForm(GroupTransactionRequest::class, 'POST', '/gt', $groupPayload, $groupRules))->isRedirect())->toBeTrue();
    expect($groupCtrl->update(finForm(GroupTransactionRequest::class, 'PUT', '/gt/10', $groupPayload, $groupRules), '10')->isRedirect())->toBeTrue();
    expect($groupCtrl->destroy(finSessionRequest('DELETE', '/gt/10'), '10')->isRedirect())->toBeTrue();

    $teacherPayload = [
        'academic_year_id' => 3,
        'billing_month' => '2026-08',
        'amount' => [100],
        'paid' => [90],
        'bonus' => [5],
        'discounted' => [5],
        'payment_status_id' => [1],
        'teacher_id' => [7],
        'group_id' => [2],
        'subject_id' => [4],
        'payment_type' => ['hourly'],
        'save' => 'close',
    ];
    $teacherRules = [
        'academic_year_id' => 'required',
        'billing_month' => 'required',
        'amount' => 'required',
        'paid' => 'required|array',
        'bonus' => 'required|array',
        'discounted' => 'required|array',
        'payment_status_id' => 'required|array',
        'teacher_id' => 'required|array',
        'payment_type' => 'required|array',
    ];
    $teacherCtrl = new TeacherGroupTransactionController($teacherRepo);
    expect($teacherCtrl->store(finForm(TeacherGroupTransactionRequest::class, 'POST', '/tt', $teacherPayload, $teacherRules))->isRedirect())->toBeTrue();
    expect($teacherCtrl->update(finForm(TeacherGroupTransactionRequest::class, 'PUT', '/tt/11', $teacherPayload, $teacherRules), '11')->isRedirect())->toBeTrue();
    expect($teacherCtrl->destroy(finSessionRequest('DELETE', '/tt/11'), '11')->isRedirect())->toBeTrue();

    $expensePayload = [
        'expenses_type_id' => 1,
        'value' => 50,
        'note' => 'n',
        'finance_date' => '2026-08-01',
        'save' => 'close',
    ];
    $expenseRules = [
        'expenses_type_id' => 'required',
        'value' => 'required',
        'note' => 'nullable',
        'finance_date' => 'nullable',
    ];
    $expenseCtrl = new ExpensesController;
    expect($expenseCtrl->store(finForm(ExpensesRequest::class, 'POST', '/ex', $expensePayload, $expenseRules))->isRedirect())->toBeTrue();
    expect($expenseCtrl->update(finForm(ExpensesRequest::class, 'PUT', '/ex/12', $expensePayload, $expenseRules), '12')->isRedirect())->toBeTrue();
    expect($expenseCtrl->destroy(finSessionRequest('DELETE', '/ex/12'), '12')->isRedirect())->toBeTrue();

    Http::assertSent(fn ($sent) => $sent->method() === 'POST'
        && $sent->url() === FIN_NEST_BASE.'/financials/student-transactions'
        && $sent['months'][0]['billing_month'] === '2026-08');
    Http::assertSent(fn ($sent) => $sent->method() === 'POST'
        && $sent->url() === FIN_NEST_BASE.'/financials/group-transactions'
        && $sent['students'][0]['student_id'] === '1');
    Http::assertSent(fn ($sent) => $sent->method() === 'POST'
        && $sent->url() === FIN_NEST_BASE.'/financials/teacher-transactions'
        && $sent['lines'][0]['teacher_id'] === '7');
    Http::assertSentCount(12);
});
