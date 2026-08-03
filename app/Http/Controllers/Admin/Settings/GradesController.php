<?php

namespace App\Http\Controllers\Admin\Settings;

use App\Authorization\Exceptions\NestAuthorizationSessionRejected;
use App\Http\Controllers\Controller;
use App\Http\Requests\Settings\ExamEnrollmentGradesRequest;
use App\NestApi\NestAdminApiClient;
use App\NestApi\NestSettingsAdminBridge;
use App\RepositoryInterface\GradeRepositoryInterface;
use DataTables;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Routing\Controllers\HasMiddleware;
use Illuminate\Routing\Controllers\Middleware;
use Illuminate\Support\Facades\App;
use Illuminate\View\View;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;

class GradesController extends Controller implements HasMiddleware
{
    use NestSettingsAdminBridge;

    protected $gradeRepository;
    protected $subjectRepository;

    public static function middleware(): array
    {
        return [
            new Middleware('permission:View Subject Grades', only: ['index']),
            new Middleware('permission:Create Subject Grades', only: ['create', 'store']),
            new Middleware('permission:Edit Subject Grades', only: ['edit', 'update']),
            new Middleware('permission:Delete Subject Grades', only: ['destroy']),
        ];
    }

    public function __construct(GradeRepositoryInterface $gradeRepository)
    {
        $this->gradeRepository = $gradeRepository;
        $this->subjectRepository = App::make('SubjectCrudRepository');
    }

    public function index(Request $request)
    {
        if ($request->ajax()) {
            if ($this->nestSettingsEnabled()) {
                $grades = $this->nestSettingsListRows(
                    $request,
                    'settings/subject-grades',
                    ['id', 'name', 'final_grade', 'grading_type'],
                );

                return DataTables::of($grades)
                    ->addColumn('exam_name', fn ($exam) => $exam->name)
                    ->addColumn('final_grade', fn ($exam) => $exam->final_grade)
                    ->addColumn('grading_type', fn ($exam) => $exam->grading_type)
                    ->addColumn('actions', 'admin.pages.settings.grade-system.partials.actions')
                    ->rawColumns(['actions'])
                    ->make(true);
            }

            $grades = $this->gradeRepository->getAll();

            return DataTables::of($grades)
                ->addColumn('exam_name', function ($exam) {
                    return $exam->name;
                })
                ->addColumn('final_grade', function ($exam) {
                    return $exam->final_grade;
                })
                ->addColumn('grading_type', function ($exam) {
                    return $exam->grading_type;
                })
                ->addColumn('actions', 'admin.pages.settings.grade-system.partials.actions')
                ->rawColumns(['actions'])
                ->make(true);
        }

        return view('admin.pages.settings.grade-system.index');
    }

    public function create(): View
    {
        return view('admin.pages.settings.grade-system.create');
    }

    public function store(ExamEnrollmentGradesRequest $request): RedirectResponse
    {
        // Create/update remain on Laravel — Nest bands payload differs from this FormRequest shape.
        try {
            $record = $this->gradeRepository->create($request->validated());
            if ($record) {
                toastr()->success(__('Record successfully created.'));
            } else {
                return redirect()->back();
            }
        } catch (\Exception $e) {
            toastr()->error(__('Something went wrong.'));
        }
        if ($request->save == 'new') {
            return redirect()->route(auth()->getDefaultDriver().'.grades.create');
        } elseif ($request->save == 'close') {
            return redirect()->route(auth()->getDefaultDriver().'.grades.index');
        }

        return redirect()->route(auth()->getDefaultDriver().'.grades.edit', $record);
    }

    public function edit($id): View
    {
        return view('admin.pages.settings.grade-system.edit', compact('id'));
    }

    public function update(ExamEnrollmentGradesRequest $request, $grade): RedirectResponse
    {
        try {
            $record = $this->gradeRepository->update($grade, $request->validated());
            if ($record) {
                toastr()->success(__('Record successfully updated.'));
            } else {
                return redirect()->back();
            }
        } catch (\Exception $e) {
            toastr()->error(__('Something went wrong.'));
        }
        if ($request->save == 'new') {
            return redirect()->route(auth()->getDefaultDriver().'.grades.create');
        } elseif ($request->save == 'close') {
            return redirect()->route(auth()->getDefaultDriver().'.grades.index');
        }

        return redirect()->route(auth()->getDefaultDriver().'.grades.edit', $record);
    }

    public function destroy(Request $request, $id): RedirectResponse
    {
        try {
            if ($this->nestSettingsEnabled()) {
                app(NestAdminApiClient::class)->delete($request, 'settings/subject-grades/'.$id);
                toastr()->success(__('Record successfully deleted.'));
            } else {
                $return = $this->gradeRepository->delete($id);
                if (! $return) {
                    toastr()->error(__('You cannot delete your own account.'));
                } else {
                    toastr()->success(__('Record successfully deleted.'));
                }
            }
        } catch (NestAuthorizationSessionRejected) {
            abort(401, 'Unauthenticated.');
        } catch (HttpExceptionInterface $e) {
            throw $e;
        } catch (\Exception $e) {
            toastr()->error(__('Something went wrong.'));
        }

        return redirect()->back();
    }
}
