<?php

namespace App\Http\Controllers\Admin\Settings;

use App\Authorization\Exceptions\NestAuthorizationSessionRejected;
use App\Http\Controllers\Controller;
use App\Http\Requests\Settings\TypeRequest;
use App\NestApi\NestAdminApiClient;
use App\NestApi\NestSettingsAdminBridge;
use Illuminate\Http\Request;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\App;
use Illuminate\Routing\Controllers\Middleware;
use Illuminate\Routing\Controllers\HasMiddleware;
use DataTables;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;

class TypeController extends Controller implements HasMiddleware
{
    use NestSettingsAdminBridge;

    protected $typeRepository;

    public static function middleware(): array
    {
        return [
            new Middleware('permission:View Types', only: ['index']),
            new Middleware('permission:Create Types', only: ['store']),
            new Middleware('permission:Edit Types', only: ['update', 'changeActive']),
            new Middleware('permission:Delete Types', only: ['destroy']),
        ];
    }

    public function __construct()
    {
        $this->typeRepository = App::make('TypeCrudRepository');
    }

    /**
     * Display a listing of the resource.
     */
    public function index(Request $request)
    {
        if( $request->ajax() ) {
            if ($this->nestSettingsEnabled()) {
                $types = $this->nestSettingsListRows($request, 'settings/types');

                return DataTables::of($types)
                    ->addColumn('actions', 'admin.pages.settings.types.partials.actions')
                    ->addColumn('active', 'admin.pages.settings.types.partials.active')
                    ->rawColumns(['actions', 'active'])
                    ->make(true);
            }

            $types = $this->typeRepository->getAll();
            return DataTables::of($types)
                ->addColumn('actions', 'admin.pages.settings.types.partials.actions')
                ->addColumn('active', 'admin.pages.settings.types.partials.active')
                ->rawColumns(['actions', 'active'])
                ->make(true);
        }
        return view('admin.pages.settings.types.index');
    }

    /**
     * Store a newly created resource in storage.
     */
    public function store(TypeRequest $request): RedirectResponse
    {
        try {
            if ($this->nestSettingsEnabled()) {
                app(NestAdminApiClient::class)->post($request, 'settings/types', [
                    'name' => $request->validated()['name'],
                ]);
            } else {
                $this->typeRepository->create($request->validated());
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
    public function update(TypeRequest $request, $type): RedirectResponse
    {
        try {
            $validated = $request->validated();
            if ($this->nestSettingsEnabled()) {
                app(NestAdminApiClient::class)->put($request, 'settings/types/'.$type, [
                    'locale' => $validated['locale'],
                    'name' => $validated['name'],
                ]);
            } else {
                $this->typeRepository->update($type, $validated);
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
                app(NestAdminApiClient::class)->delete($request, 'settings/types/'.$id);
            } else {
                $this->typeRepository->delete($id);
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
                $payload = app(NestAdminApiClient::class)->post($request, 'settings/types/change-active', [
                    'id' => (string) $request->id,
                    'value' => (string) $request->value,
                ], [200]);

                return response()->json($payload);
            }

            return $this->typeRepository->active($request->id, $request->value);
        } catch (NestAuthorizationSessionRejected) {
            abort(401, 'Unauthenticated.');
        } catch (HttpExceptionInterface $e) {
            throw $e;
        } catch (\Exception $e) {
            return response()->json( array('type' => 'error', 'text' => __('Something went wrong.')) );
        }
    }
}
