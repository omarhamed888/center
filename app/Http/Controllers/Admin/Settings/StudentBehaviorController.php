<?php

namespace App\Http\Controllers\Admin\Settings;

use App\Authorization\Exceptions\NestAuthorizationSessionRejected;
use Illuminate\Routing\Controllers\HasMiddleware;
use Illuminate\Routing\Controllers\Middleware;
use App\Http\Requests\Settings\StudentBehaviorRequest;
use App\Http\Controllers\Controller;
use App\NestApi\NestAdminApiClient;
use App\NestApi\NestSettingsAdminBridge;
use Illuminate\Http\Request;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\App;
use DataTables;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;

class StudentBehaviorController extends Controller implements HasMiddleware
{
    use NestSettingsAdminBridge;

    protected $studentBehaviorsRepository;

    public static function middleware(): array
    {
        return [
            new Middleware('permission:View Student Behaviors', only: ['index']),
            new Middleware('permission:Create Student Behaviors', only: ['store']),
            new Middleware('permission:Edit Student Behaviors', only: ['update', 'changeActive']),
            new Middleware('permission:Delete Student Behaviors', only: ['destroy']),
        ];
    }

    public function __construct()
    {
        $this->studentBehaviorsRepository = App::make('StudentBehaviorsCrudRepository');
    }

    /**
     * Display a listing of the resource.
     */
    public function index(Request $request)
    {
        if( $request->ajax() ) {
            if ($this->nestSettingsEnabled()) {
                $studentBehavior = $this->nestSettingsListRows(
                    $request,
                    'settings/behaviors',
                    ['id', 'name', 'active', 'color'],
                );

                return DataTables::of($studentBehavior)
                    ->addColumn('colored_name', 'admin.pages.settings.student-behaviors.partials.colored_name')
                    ->addColumn('actions', 'admin.pages.settings.student-behaviors.partials.actions')
                    ->addColumn('active', 'admin.pages.settings.student-behaviors.partials.active')
                    ->rawColumns(['actions', 'active', 'colored_name'])
                    ->make(true);
            }

            $studentBehavior = $this->studentBehaviorsRepository->getAll();
            return DataTables::of($studentBehavior)
                ->addColumn('colored_name', 'admin.pages.settings.student-behaviors.partials.colored_name')
                ->addColumn('actions', 'admin.pages.settings.student-behaviors.partials.actions')
                ->addColumn('active', 'admin.pages.settings.student-behaviors.partials.active')
                ->rawColumns(['actions', 'active', 'colored_name'])
                ->make(true);
        }
        return view('admin.pages.settings.student-behaviors.index');
    }

    /**
     * Store a newly created resource in storage.
     */
    public function store(StudentBehaviorRequest $request): RedirectResponse
    {
        try {
            $validated = $request->validated();
            if ($this->nestSettingsEnabled()) {
                app(NestAdminApiClient::class)->post($request, 'settings/behaviors', [
                    'name' => $validated['name'],
                    'color' => $validated['color'],
                ]);
            } else {
                $this->studentBehaviorsRepository->create($validated);
            }
            toastr()->success(__('Record successfully created.'));

        } catch (NestAuthorizationSessionRejected) {
            abort(401, 'Unauthenticated.');
        } catch (HttpExceptionInterface $e) {
            throw $e;
        } catch (\Exception $e) {
            toastr()->error(__('Something went wrong.'));
        }
        return redirect()->back();
    }

    /**
     * Update the specified resource in storage.
     */
    public function update(StudentBehaviorRequest $request, $student_behavior): RedirectResponse
    {
        try {
            $validated = $request->validated();
            if ($this->nestSettingsEnabled()) {
                app(NestAdminApiClient::class)->put($request, 'settings/behaviors/'.$student_behavior, [
                    'locale' => $validated['locale'],
                    'name' => $validated['name'],
                    'color' => $validated['color'],
                ]);
            } else {
                $this->studentBehaviorsRepository->update($student_behavior, $validated);
            }
            toastr()->success(__('Record successfully updated.'));
        } catch (NestAuthorizationSessionRejected) {
            abort(401, 'Unauthenticated.');
        } catch (HttpExceptionInterface $e) {
            throw $e;
        } catch (\Exception $e) {
            toastr()->error(__('Something went wrong.'));
        }
        return redirect()->back();
    }

    /**
     * Remove the specified resource from storage.
     */
    public function destroy(Request $request, $id): RedirectResponse
    {
        try {
            if ($this->nestSettingsEnabled()) {
                app(NestAdminApiClient::class)->delete($request, 'settings/behaviors/'.$id);
            } else {
                $this->studentBehaviorsRepository->delete($id);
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
            if ($this->nestSettingsEnabled()) {
                $payload = app(NestAdminApiClient::class)->post($request, 'settings/behaviors/change-active', [
                    'id' => (string) $request->id,
                    'value' => (string) $request->value,
                ], [200]);

                return response()->json($payload);
            }

            return $this->studentBehaviorsRepository->active($request->id, $request->value);
        } catch (NestAuthorizationSessionRejected) {
            abort(401, 'Unauthenticated.');
        } catch (HttpExceptionInterface $e) {
            throw $e;
        } catch (\Exception $e) {
            return response()->json( array('type' => 'error', 'text' => __('Something went wrong.')) );
        }
    }
}
