<?php

namespace App\Http\Controllers\Admin\StudentAffairs;

use App\Authorization\Exceptions\NestAuthorizationSessionRejected;
use App\Http\Controllers\Controller;
use App\Http\Requests\StudentAffairs\GroupScheduleRequest;
use App\NestApi\NestAdminApiClient;
use App\NestApi\NestGroupsAdminBridge;
use App\RepositoryInterface\GroupScheduleInterface;
use DataTables;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Routing\Controllers\HasMiddleware;
use Illuminate\Routing\Controllers\Middleware;
use Illuminate\View\View;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;

class GroupScheduleController extends Controller implements HasMiddleware
{
    use NestGroupsAdminBridge;

    protected $groupScheduleRepository;

    public static function middleware(): array
    {
        return [
            new Middleware('permission:View Group Schedules', only: ['index']),
            new Middleware('permission:Create Group Schedules', only: ['create', 'store']),
            new Middleware('permission:Edit Group Schedules', only: ['edit', 'update', 'changeActive']),
            new Middleware('permission:Delete Group Schedules', only: ['destroy']),
        ];
    }

    public function __construct(GroupScheduleInterface $groupScheduleRepository)
    {
        $this->groupScheduleRepository = $groupScheduleRepository;
    }

    /**
     * Display a listing of the resource.
     */
    public function index(Request $request)
    {
        if ($request->ajax()) {
            if ($this->nestGroupsEnabled()) {
                $data = $this->nestGroupScheduleListRows($request);

                return DataTables::of($data)
                    ->addColumn('actions', function ($row) {
                        return view('admin.pages.student-affairs.group-schedules.partials.actions', [
                            'group_id' => $row->group_id,
                            'subject_id' => $row->subject_id,
                            'start_time' => $row->start_time,
                        ]);
                    })
                    ->addColumn('day', function ($schedule) {
                        return __(WEEK_DAYES[$schedule->day_of_week] ?? 'Unknown');
                    })
                    ->rawColumns(['actions'])
                    ->make(true);
            }

            $data = $this->groupScheduleRepository->getAll();

            return DataTables::of($data)
                ->addColumn('actions', function ($row) {
                    return view('admin.pages.student-affairs.group-schedules.partials.actions', [
                        'group_id' => $row->group_id,
                        'subject_id' => $row->subject_id,
                        'start_time' => $row->start_time,
                    ]);
                })
                ->addColumn('day', function ($schedule) {
                    return __(WEEK_DAYES[$schedule->day_of_week]);
                })
                ->rawColumns(['actions'])
                ->make(true);
        }

        return view('admin.pages.student-affairs.group-schedules.index');
    }

    /**
     * Show the form for creating a new resource.
     */
    public function create(): View
    {
        return view('admin.pages.student-affairs.group-schedules.create');
    }

    /**
     * Store a newly created resource in storage.
     */
    public function store(GroupScheduleRequest $request): RedirectResponse
    {
        try {
            if ($this->nestGroupsEnabled()) {
                $created = app(NestAdminApiClient::class)->post(
                    $request,
                    'groups/group-schedules',
                    $this->nestGroupScheduleMutationBody($request->validated()),
                );
                $record = [$created['group_id'] ?? $request->validated()['group_id'], $created['subject_id'] ?? $request->validated()['subject_id']];
                toastr()->success(__('Record successfully created.'));
            } else {
                $record = $this->groupScheduleRepository->create($request->validated());
                if ($record) {
                    toastr()->success(__('Record successfully created.'));
                } else {
                    return redirect()->back();
                }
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
            return redirect()->route(auth()->getDefaultDriver().'.group-schedules.create');
        } elseif ($request->save == 'close') {
            return redirect()->route(auth()->getDefaultDriver().'.group-schedules.index');
        }

        return redirect()->route(auth()->getDefaultDriver().'.group-schedules.edit', $record);
    }

    /**
     * Show the form for editing the specified resource.
     */
    public function edit($group_id, $subject_id): View
    {
        return view('admin.pages.student-affairs.group-schedules.edit', compact('group_id', 'subject_id'));
    }

    /**
     * Update the specified resource in storage.
     */
    public function update(GroupScheduleRequest $request, $group_id, $subject_id): RedirectResponse
    {
        try {
            if ($this->nestGroupsEnabled()) {
                app(NestAdminApiClient::class)->put(
                    $request,
                    'groups/group-schedules/'.$group_id.'/'.$subject_id,
                    $this->nestGroupScheduleMutationBody($request->validated()),
                );
                toastr()->success(__('Record successfully updated.'));
            } else {
                $record = $this->groupScheduleRepository->update($group_id, $subject_id, $request->validated());
                if ($record) {
                    toastr()->success(__('Record successfully updated.'));
                } else {
                    return redirect()->back();
                }
            }
        } catch (NestAuthorizationSessionRejected) {
            abort(401, 'Unauthenticated.');
        } catch (HttpExceptionInterface $e) {
            throw $e;
        } catch (\Exception $e) {
            toastr()->error(__('Something went wrong.'));
        }
        if ($request->save == 'new') {
            return redirect()->route(auth()->getDefaultDriver().'.group-schedules.create');
        } elseif ($request->save == 'close') {
            return redirect()->route(auth()->getDefaultDriver().'.group-schedules.index');
        }

        return redirect()->route(auth()->getDefaultDriver().'.group-schedules.edit', [$group_id, $subject_id]);
    }

    /**
     * Remove the specified resource from storage.
     */
    public function destroy(Request $request, $group_id, $subject_id): RedirectResponse
    {
        try {
            if ($this->nestGroupsEnabled()) {
                app(NestAdminApiClient::class)->delete($request, 'groups/group-schedules/'.$group_id.'/'.$subject_id);
                toastr()->success(__('Record successfully deleted.'));
            } else {
                $return = $this->groupScheduleRepository->delete($group_id, $subject_id);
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
