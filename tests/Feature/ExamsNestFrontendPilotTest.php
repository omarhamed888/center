<?php

use App\Http\Controllers\Admin\StudentAffairs\ExamEnrollmentController;
use App\Http\Controllers\Admin\StudentAffairs\ExamGradesController;
use App\Http\Requests\StudentAffairs\ExamEnrollmentRequest;
use App\Http\Requests\StudentAffairs\ExamGradesRequest;
use App\Identity\NestTokenStore;
use App\NestApi\NestAdminApiClient;
use App\RepositoryInterface\ExamEnrollmentInterface;
use Illuminate\Contracts\Encryption\Encrypter;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Validator;

const EXAMS_NEST_BASE = 'http://127.0.0.1:3001/api/v1';
const EXAMS_NEST_TOKEN = 'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA';

function examsAjaxRequest(string $uri): Request
{
    $request = Request::create($uri, 'GET', [], [], [], [
        'HTTP_X-Requested-With' => 'XMLHttpRequest',
    ]);
    $request->headers->set('X-Requested-With', 'XMLHttpRequest');
    $request->setLaravelSession(app('session.store'));
    $request->session()->start();
    (new NestTokenStore(app(Encrypter::class)))->put($request, EXAMS_NEST_TOKEN);

    return $request;
}

function examsSessionRequest(string $method, string $uri, array $data = [], array $files = []): Request
{
    $request = Request::create($uri, $method, $data, [], $files);
    $request->setLaravelSession(app('session.store'));
    $request->session()->start();
    (new NestTokenStore(app(Encrypter::class)))->put($request, EXAMS_NEST_TOKEN);

    return $request;
}

function enableExamsNestMode(): void
{
    config([
        'identity.mode' => 'nest',
        'identity.nest.runtime_exams_enabled' => true,
    ]);
    app()->singleton(NestAdminApiClient::class, fn () => new NestAdminApiClient(
        new NestTokenStore(app(Encrypter::class)),
        EXAMS_NEST_BASE,
        500,
        2000,
    ));
    Auth::shouldUse('admin');
}

function examsForm(string $formClass, string $method, string $uri, array $data, array $rules, array $files = [])
{
    $base = examsSessionRequest($method, $uri, $data, $files);
    $form = $formClass::createFrom($base);
    $form->setContainer(app());
    $form->setRedirector(app('redirect'));
    $form->setValidator(Validator::make($data, $rules));

    return $form;
}

function bindExamLookups(): ExamEnrollmentInterface
{
    foreach (['SubjectCrudRepository', 'TeacherCrudRepository', 'AcademicYearCrudRepository', 'GroupsCrudRepository', 'examGradesCrudRepository'] as $binding) {
        $repo = Mockery::mock();
        $repo->shouldNotReceive('getAll');
        $repo->shouldNotReceive('create');
        $repo->shouldNotReceive('update');
        $repo->shouldNotReceive('delete');
        app()->instance($binding, $repo);
    }

    $examRepo = Mockery::mock(ExamEnrollmentInterface::class);
    $examRepo->shouldNotReceive('getAll');
    $examRepo->shouldNotReceive('create');
    $examRepo->shouldNotReceive('update');
    $examRepo->shouldNotReceive('delete');

    return $examRepo;
}

it('loads exam enrollment and exam grades ajax lists from Nest when exams runtime is enabled', function () {
    enableExamsNestMode();
    $examRepo = bindExamLookups();

    Http::fake([
        EXAMS_NEST_BASE.'/exams/exam-enrollments' => Http::response([
            [
                'id' => '1',
                'name' => 'Midterm',
                'test_date' => '2026-08-03',
                'group_id' => '4',
                'subject_id' => '5',
                'teacher_id' => '6',
                'group_name' => 'Group Four',
                'subject_name' => 'Physics',
                'teacher_name' => 'Omar',
                'image' => null,
            ],
        ], 200, ['Content-Type' => 'application/json; charset=utf-8']),
        EXAMS_NEST_BASE.'/exams/exam-grades' => Http::response([
            [
                'test_id' => '1',
                'name' => 'Midterm',
                'test_date' => '2026-08-03',
                'student_grade_count' => 3,
            ],
        ], 200, ['Content-Type' => 'application/json; charset=utf-8']),
    ]);

    $enrollmentResponse = (new ExamEnrollmentController($examRepo))->index(examsAjaxRequest('/exam-enrollment'));
    expect($enrollmentResponse->getData(true)['data'][0]['name'])->toBe('Midterm')
        ->and(data_get($enrollmentResponse->getData(true)['data'][0], 'group.name'))->toBe('Group Four')
        ->and($enrollmentResponse->getData(true)['data'][0]['subject'])->toBe('Physics')
        ->and($enrollmentResponse->getData(true)['data'][0]['teacher'])->toBe('Omar');

    $gradesResponse = (new ExamGradesController($examRepo))->index(examsAjaxRequest('/exam-grade'));
    expect($gradesResponse->getData(true)['data'][0]['id'])->toBe('1')
        ->and($gradesResponse->getData(true)['data'][0]['name'])->toBe('Midterm');

    Http::assertSentCount(2);
});

it('keeps exam enrollment ajax list on legacy repository with zero Nest calls when flags are off', function () {
    config([
        'identity.mode' => 'legacy',
        'identity.nest.runtime_exams_enabled' => false,
    ]);
    Auth::shouldUse('admin');

    foreach (['SubjectCrudRepository', 'TeacherCrudRepository', 'AcademicYearCrudRepository'] as $binding) {
        app()->instance($binding, Mockery::mock());
    }

    $row = new class
    {
        public $id = 1;

        public $name = 'Legacy Exam';

        public $test_date = '2026-01-01';

        public $subject;

        public $teacher;

        public $group;

        public function __construct()
        {
            $this->subject = (object) ['name' => 'Math'];
            $this->teacher = (object) ['name' => 'T'];
            $this->group = (object) ['name' => 'G'];
        }

        public function getRawOriginal($key)
        {
            return null;
        }
    };
    $examRepo = Mockery::mock(ExamEnrollmentInterface::class);
    $examRepo->shouldReceive('getAll')->once()->andReturn(collect([$row]));
    Http::fake();

    $request = Request::create('/exam-enrollment', 'GET', [], [], [], [
        'HTTP_X-Requested-With' => 'XMLHttpRequest',
    ]);
    $request->headers->set('X-Requested-With', 'XMLHttpRequest');

    $response = (new ExamEnrollmentController($examRepo))->index($request);
    expect($response->getData(true)['data'][0]['name'])->toBe('Legacy Exam');
    Http::assertNothingSent();
});

it('mutates exam enrollments through Nest when exams runtime is enabled', function () {
    enableExamsNestMode();
    $examRepo = bindExamLookups();

    Http::fake([
        EXAMS_NEST_BASE.'/exams/exam-enrollments' => Http::response(
            ['id' => '9', 'name' => 'E1'],
            201,
            ['Content-Type' => 'application/json; charset=utf-8'],
        ),
        EXAMS_NEST_BASE.'/exams/exam-enrollments/9' => Http::sequence()
            ->push(['id' => '9', 'name' => 'E1u'], 200, ['Content-Type' => 'application/json; charset=utf-8'])
            ->push(null, 204),
        EXAMS_NEST_BASE.'/exams/exam-enrollments/9/file' => Http::sequence()
            ->push(['id' => '9', 'image' => 'exams/one.pdf'], 201, ['Content-Type' => 'application/json; charset=utf-8'])
            ->push(['id' => '9', 'image' => 'exams/two.pdf'], 201, ['Content-Type' => 'application/json; charset=utf-8']),
    ]);

    $payload = [
        'name' => 'E1',
        'group_id' => 1,
        'subject_id' => 2,
        'test_date' => '2026-08-03',
        'final_grade' => 100,
        'grading_type' => 'percentage',
        'grade_ids' => [3, 4],
        'min_value' => [0, 50],
        'max_value' => [49, 100],
        'save' => 'close',
    ];
    $createFile = UploadedFile::fake()->create('one.pdf', 10, 'application/pdf');
    $updateFile = UploadedFile::fake()->create('two.pdf', 10, 'application/pdf');
    $rules = [
        'name' => 'required',
        'group_id' => 'required',
        'subject_id' => 'required',
        'test_date' => 'nullable',
    ];

    $controller = new ExamEnrollmentController($examRepo);
    expect($controller->store(examsForm(ExamEnrollmentRequest::class, 'POST', '/exam-enrollment', $payload, $rules, ['image' => $createFile]))->isRedirect())->toBeTrue();
    expect($controller->update(examsForm(ExamEnrollmentRequest::class, 'PUT', '/exam-enrollment/9', $payload + ['name' => 'E1u'], $rules, ['image' => $updateFile]), '9')->isRedirect())->toBeTrue();
    expect($controller->destroy(examsSessionRequest('DELETE', '/exam-enrollment/9'), '9')->isRedirect())->toBeTrue();

    Http::assertSent(fn ($sent) => $sent->method() === 'POST'
        && $sent->url() === EXAMS_NEST_BASE.'/exams/exam-enrollments'
        && $sent['grades'][0]['grade_settings_id'] === '3'
        && $sent['final_grade'] === 100);
    Http::assertSent(fn ($sent) => $sent->method() === 'POST'
        && $sent->url() === EXAMS_NEST_BASE.'/exams/exam-enrollments/9/file');
    Http::assertSentCount(5);
});

it('proxies the authenticated Nest exam binary download with bounded headers', function () {
    enableExamsNestMode();
    $examRepo = bindExamLookups();
    $bytes = "%PDF-1.7\nexam";
    Http::fake([
        EXAMS_NEST_BASE.'/exams/exam-enrollments/9/file' => Http::response($bytes, 200, [
            'Content-Type' => 'application/pdf',
            'Content-Disposition' => 'attachment; filename="exam.pdf"',
            'Content-Length' => (string) strlen($bytes),
            'X-Untrusted-Upstream' => 'must-not-forward',
        ]),
    ]);

    $response = (new ExamEnrollmentController($examRepo))->downloadExam(
        examsSessionRequest('GET', '/exam-enrollment/download/9'),
        '9',
    );

    expect($response->getContent())->toBe($bytes)
        ->and($response->headers->get('Content-Type'))->toContain('application/pdf')
        ->and($response->headers->has('X-Untrusted-Upstream'))->toBeFalse();
});

it('upserts exam grades and imports excel through Nest when exams runtime is enabled', function () {
    enableExamsNestMode();
    $examRepo = bindExamLookups();

    Http::fake([
        EXAMS_NEST_BASE.'/exams/exam-grades/1' => Http::sequence()
            ->push(
                ['test_id' => '1', 'students' => []],
                200,
                ['Content-Type' => 'application/json; charset=utf-8'],
            )
            ->push(
                ['test_id' => '1', 'students' => []],
                200,
                ['Content-Type' => 'application/json; charset=utf-8'],
            )
            ->push(null, 204),
        EXAMS_NEST_BASE.'/exams/exam-grades/import' => Http::response(
            ['imported' => 2, 'errors' => []],
            200,
            ['Content-Type' => 'application/json; charset=utf-8'],
        ),
    ]);

    $controller = new ExamGradesController($examRepo);
    $payload = [
        'test_id' => 1,
        'academic_year_id' => 1,
        'student_ids' => [10, 11],
        'grades' => [10 => 80, 11 => 90],
        'attend' => [10 => 1, 11 => 1],
        'save' => 'close',
    ];
    $rules = [
        'test_id' => 'required',
        'academic_year_id' => 'required',
        'student_ids' => 'required|array',
        'grades' => 'nullable|array',
        'attend' => 'nullable|array',
    ];

    expect($controller->store(examsForm(ExamGradesRequest::class, 'POST', '/exam-grade', $payload, $rules))->isRedirect())->toBeTrue();
    expect($controller->update(examsForm(ExamGradesRequest::class, 'PUT', '/exam-grade/1', $payload, $rules), '1')->isRedirect())->toBeTrue();

    Http::assertSent(fn ($sent) => $sent->method() === 'PUT'
        && $sent->url() === EXAMS_NEST_BASE.'/exams/exam-grades/1'
        && $sent['scores'][0]['student_id'] === '10'
        && $sent['scores'][0]['grade'] === 80);

    $uploadFile = UploadedFile::fake()->create(
        'grades.xlsx',
        100,
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    );
    $upload = Request::create('/upload-exam-grades', 'POST', [], [], [
        'excel_file' => $uploadFile,
    ]);
    $upload->setLaravelSession(app('session.store'));
    $upload->session()->start();
    (new NestTokenStore(app(Encrypter::class)))->put($upload, EXAMS_NEST_TOKEN);

    expect((new ExamEnrollmentController($examRepo))->uploadExamGrades($upload)->isRedirect())->toBeTrue();
    Http::assertSent(fn ($sent) => str_contains($sent->url(), '/exams/exam-grades/import'));

    expect($controller->destroy(examsSessionRequest('DELETE', '/exam-grade/1'), '1')->isRedirect())->toBeTrue();
    Http::assertSent(fn ($sent) => $sent->method() === 'DELETE'
        && $sent->url() === EXAMS_NEST_BASE.'/exams/exam-grades/1');
});

it('loads ExamDetails Livewire roster from Nest exam-grades show when exams runtime is enabled', function () {
    enableExamsNestMode();

    Http::fake([
        EXAMS_NEST_BASE.'/exams/exam-grades/7' => Http::response([
            'test_id' => '7',
            'name' => 'Final',
            'test_date' => '2026-08-03',
            'group_id' => '4',
            'academic_year_id' => '1',
            'subject_id' => '5',
            'teacher_id' => '6',
            'final_grade' => 100,
            'grading_type' => 'absolute',
            'students' => [
                [
                    'student_id' => '10',
                    'student_name' => 'Sara',
                    'student_code' => 'S10',
                    'grade' => 88,
                    'attend' => true,
                    'exam_grade_id' => '99',
                ],
                [
                    'student_id' => '11',
                    'student_name' => 'Omar',
                    'student_code' => 'S11',
                    'grade' => null,
                    'attend' => false,
                    'exam_grade_id' => null,
                ],
            ],
            'grades' => [],
        ], 200, ['Content-Type' => 'application/json; charset=utf-8']),
        EXAMS_NEST_BASE.'/exams/exam-enrollments' => Http::response([
            [
                'id' => '8',
                'name' => 'Quiz',
                'test_date' => '2026-08-01',
                'group_id' => '4',
                'subject_id' => '5',
                'teacher_id' => '6',
                'image' => null,
            ],
            [
                'id' => '7',
                'name' => 'Final',
                'test_date' => '2026-08-03',
                'group_id' => '4',
                'subject_id' => '5',
                'teacher_id' => '6',
                'image' => null,
            ],
        ], 200, ['Content-Type' => 'application/json; charset=utf-8']),
        EXAMS_NEST_BASE.'/exams/exam-grades' => Http::response([
            [
                'test_id' => '7',
                'name' => 'Final',
                'test_date' => '2026-08-03',
                'student_grade_count' => 1,
            ],
        ], 200, ['Content-Type' => 'application/json; charset=utf-8']),
    ]);

    app()->instance('request', examsSessionRequest('GET', '/exam-grade/create'));

    $component = new \App\Livewire\Admin\ExamDetails;
    $method = new ReflectionMethod($component, 'loadNestExamDetails');
    $method->setAccessible(true);
    $method->invoke($component, '7');

    expect($component->examDetails->name)->toBe('Final')
        ->and($component->examDetails->group->id)->toBe('4')
        ->and($component->final_grade)->toBe(100)
        ->and($component->grades['10'])->toBe(88)
        ->and($component->attend['11'])->toBeFalse()
        ->and($component->students)->toHaveCount(2)
        ->and($component->students[0]->student->name)->toBe('Sara');

    $selectable = new ReflectionMethod($component, 'nestExamGradesSelectableExams');
    $selectable->setAccessible(true);
    $exams = $selectable->invoke($component, examsSessionRequest('GET', '/exam-grade/create'));
    expect($exams)->toHaveCount(1)
        ->and($exams[0]->id)->toBe('8')
        ->and($exams[0]->name)->toBe('Quiz');
});
