<?php

namespace App\Http\Controllers\Admin\Settings;

use App\Authorization\Exceptions\NestAuthorizationSessionRejected;
use App\Http\Requests\Settings\ClassroomRequest;
use Illuminate\Routing\Controllers\HasMiddleware;
use Illuminate\Routing\Controllers\Middleware;
use Illuminate\Http\RedirectResponse;
use App\Http\Controllers\Controller;
use App\NestApi\NestAdminApiClient;
use App\NestApi\NestSettingsAdminBridge;
use Illuminate\Support\Facades\App;
use Illuminate\Http\Request;
use DataTables;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;

class ClassroomController extends Controller implements HasMiddleware
{
    use NestSettingsAdminBridge;

    protected $classroomRepository;

    public static function middleware(): array
    {
        return [
            new Middleware('permission:View Classrooms', only: ['index']),
            new Middleware('permission:Create Classrooms', only: ['store']),
            new Middleware('permission:Edit Classrooms', only: ['update', 'changeActive']),
            new Middleware('permission:Delete Classrooms', only: ['destroy']),
        ];
    }

    public function __construct()
    {
        $this->classroomRepository = App::make('ClassroomCrudRepository');
    }

    /**
     * Display a listing of the resource.
     */
    public function index(Request $request)
    {
        if( $request->ajax() ) {
            if ($this->nestSettingsEnabled()) {
                $classrooms = $this->nestSettingsListRows($request, 'settings/classrooms');

                return DataTables::of($classrooms)
                    ->addColumn('actions', 'admin.pages.settings.classrooms.partials.actions')
                    ->addColumn('active', 'admin.pages.settings.classrooms.partials.active')
                    ->rawColumns(['actions', 'active'])
                    ->make(true);
            }

            $classrooms = $this->classroomRepository->getAll();
            return DataTables::of($classrooms)
                ->addColumn('actions', 'admin.pages.settings.classrooms.partials.actions')
                ->addColumn('active', 'admin.pages.settings.classrooms.partials.active')
                ->rawColumns(['actions', 'active'])
                ->make(true);
        }
        return view('admin.pages.settings.classrooms.index');
    }

    /**
     * Store a newly created resource in storage.
     */
    public function store(ClassroomRequest $request): RedirectResponse
    {
        try {
            if ($this->nestSettingsEnabled()) {
                app(NestAdminApiClient::class)->post($request, 'settings/classrooms', [
                    'name' => $request->validated()['name'],
                ]);
            } else {
                $this->classroomRepository->create($request->validated());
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
    public function update(ClassroomRequest $request, $classrooms): RedirectResponse
    {
        try {
            $validated = $request->validated();
            if ($this->nestSettingsEnabled()) {
                app(NestAdminApiClient::class)->put($request, 'settings/classrooms/'.$classrooms, [
                    'locale' => $validated['locale'],
                    'name' => $validated['name'],
                ]);
            } else {
                $this->classroomRepository->update($classrooms, $validated);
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
                app(NestAdminApiClient::class)->delete($request, 'settings/classrooms/'.$id);
            } else {
                $this->classroomRepository->delete($id);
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
                $payload = app(NestAdminApiClient::class)->post($request, 'settings/classrooms/change-active', [
                    'id' => (string) $request->id,
                    'value' => (string) $request->value,
                ], [200]);

                return response()->json($payload);
            }

            return $this->classroomRepository->active($request->id, $request->value);
        } catch (NestAuthorizationSessionRejected) {
            abort(401, 'Unauthenticated.');
        } catch (HttpExceptionInterface $e) {
            throw $e;
        } catch (\Exception $e) {
            return response()->json( array('type' => 'error', 'text' => __('Something went wrong.')) );
        }
    }
}
