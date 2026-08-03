<?php

namespace App\Http\Controllers\Admin\Settings;

use App\Authorization\Exceptions\NestAuthorizationSessionRejected;
use App\Http\Controllers\Controller;
use App\Http\Requests\Settings\TotalGradeRequest;
use App\NestApi\NestAdminApiClient;
use App\NestApi\NestSettingsAdminBridge;
use DataTables;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Routing\Controllers\HasMiddleware;
use Illuminate\Routing\Controllers\Middleware;
use Illuminate\Support\Facades\App;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;

class TotalGradeController extends Controller implements HasMiddleware
{
    use NestSettingsAdminBridge;

    protected $totalGradeRepository;

    public static function middleware(): array
    {
        return [
            new Middleware('permission:View Total Grades', only: ['index']),
            new Middleware('permission:Create Total Grades', only: ['store']),
            new Middleware('permission:Edit Total Grades', only: ['update', 'changeActive']),
            new Middleware('permission:Delete Total Grades', only: ['destroy']),
        ];
    }

    public function __construct()
    {
        $this->totalGradeRepository = App::make('TotalGradesCrudRepository');
    }

    public function index(Request $request)
    {
        if ($request->ajax()) {
            if ($this->nestSettingsEnabled()) {
                $total_grades = $this->nestSettingsListRows(
                    $request,
                    'settings/total-grades',
                    ['id', 'final_grade', 'grading_type'],
                );

                return DataTables::of($total_grades)
                    ->addColumn('grading_type', fn ($grade) => __($grade->grading_type))
                    ->addColumn('actions', 'admin.pages.settings.total-grades.partials.actions')
                    ->rawColumns(['actions'])
                    ->make(true);
            }

            $total_grades = $this->totalGradeRepository->getAll();

            return DataTables::of($total_grades)
                ->addColumn('grading_type', function ($grade) {
                    return __($grade->grading_type);
                })
                ->addColumn('actions', 'admin.pages.settings.total-grades.partials.actions')
                ->rawColumns(['actions'])
                ->make(true);
        }

        return view('admin.pages.settings.total-grades.index');
    }

    public function create()
    {
        return view('admin.pages.settings.total-grades.create');
    }

    public function store(TotalGradeRequest $request): RedirectResponse
    {
        try {
            $validated = $request->validated();
            if ($this->nestSettingsEnabled()) {
                $created = app(NestAdminApiClient::class)->post(
                    $request,
                    'settings/total-grades',
                    $this->nestTotalGradeBody($validated),
                );
                $gradeId = $created['id'] ?? null;
                toastr()->success(__('Record successfully created.'));
            } else {
                $grade = $this->totalGradeRepository->create($validated);
                $gradeId = $grade->id;
                toastr()->success(__('Record successfully created.'));
            }
        } catch (NestAuthorizationSessionRejected) {
            abort(401, 'Unauthenticated.');
        } catch (HttpExceptionInterface $e) {
            throw $e;
        } catch (\Exception $e) {
            toastr()->error(__('Something went wrong.'));

            return redirect()->back();
        }
        if ($request->save == 'new') {
            return redirect()->route(auth()->getDefaultDriver().'.total-grades.create');
        } elseif ($request->save == 'close') {
            return redirect()->route(auth()->getDefaultDriver().'.total-grades.index');
        }

        return redirect()->route(auth()->getDefaultDriver().'.total-grades.edit', $gradeId);
    }

    public function edit($gradeId)
    {
        $grade = $this->totalGradeRepository->findById($gradeId);

        return view('admin.pages.settings.total-grades.edit', compact('grade'));
    }

    public function update(TotalGradeRequest $request, $total_grade): RedirectResponse
    {
        try {
            $validated = $request->validated();
            if ($this->nestSettingsEnabled()) {
                app(NestAdminApiClient::class)->put(
                    $request,
                    'settings/total-grades/'.$total_grade,
                    $this->nestTotalGradeBody($validated),
                );
            } else {
                $this->totalGradeRepository->update($total_grade, $validated);
            }
            toastr()->success(__('Record successfully updated.'));
        } catch (NestAuthorizationSessionRejected) {
            abort(401, 'Unauthenticated.');
        } catch (HttpExceptionInterface $e) {
            throw $e;
        } catch (\Exception $e) {
            toastr()->error(__('Something went wrong.'));
        }
        if ($request->save == 'new') {
            return redirect()->route(auth()->getDefaultDriver().'.total-grades.create');
        } elseif ($request->save == 'close') {
            return redirect()->route(auth()->getDefaultDriver().'.total-grades.index');
        }

        return redirect()->back();
    }

    public function destroy(Request $request, $id): RedirectResponse
    {
        try {
            if ($this->nestSettingsEnabled()) {
                app(NestAdminApiClient::class)->delete($request, 'settings/total-grades/'.$id);
            } else {
                $this->totalGradeRepository->delete($id);
            }
            toastr()->success(__('Record successfully deleted.'));
        } catch (NestAuthorizationSessionRejected) {
            abort(401, 'Unauthenticated.');
        } catch (HttpExceptionInterface $e) {
            throw $e;
        } catch (\Exception $e) {
            toastr()->error(__('Something went wrong.'));
        }

        return redirect()->back();
    }

    public function changeActive(Request $request)
    {
        try {
            return $this->totalGradeRepository->active($request->id, $request->value);
        } catch (\Exception $e) {
            return response()->json(['type' => 'error', 'text' => __('Something went wrong.')]);
        }
    }

    /**
     * @param  array<string, mixed>  $validated
     * @return array{final_grade: int, grading_type: string, ratings: list<array{grade_settings_id: string, min_value: float|int, max_value: float|int}>}
     */
    protected function nestTotalGradeBody(array $validated): array
    {
        $ratings = [];
        foreach ($validated['grade_ids'] as $index => $gradeSettingsId) {
            $ratings[] = [
                'grade_settings_id' => (string) $gradeSettingsId,
                'min_value' => $validated['min_value'][$index] + 0,
                'max_value' => $validated['max_value'][$index] + 0,
            ];
        }

        return [
            'final_grade' => (int) $validated['final_grade'],
            'grading_type' => $validated['grading_type'],
            'ratings' => $ratings,
        ];
    }
}
