<?php

namespace App\Http\Controllers\Admin\StudentAffairs;

use App\Http\Requests\StudentAffairs\GroupScheduleRequest;
use Illuminate\Routing\Controllers\HasMiddleware;
use Illuminate\Routing\Controllers\Middleware;
use App\RepositoryInterface\GroupScheduleInterface;
use Illuminate\Http\RedirectResponse;
use App\Http\Controllers\Controller;
use Illuminate\Support\Facades\App;
use Illuminate\View\View;
use Illuminate\Http\Request;
use App\Models\GroupSchedule;
use DataTables;

class GroupScheduleController extends Controller implements HasMiddleware
{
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
        if( $request->ajax() ) {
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
            $record = $this->groupScheduleRepository->create($request->validated());
            if ($record)
                toastr()->success(__('Record successfully created.'));
            else
                return redirect()->back();
        } catch (\Exception $e) {
            //dd($e->getMessage());
            toastr()->error(__('Something went wrong.'));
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
            $record = $this->groupScheduleRepository->update($group_id, $subject_id, $request->validated());
            if ($record)
                toastr()->success(__('Record successfully updated.'));
            else
                return redirect()->back();  
        } catch (\Exception $e) {
            // dd($e->getMessage());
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
    public function destroy($group_id, $subject_id): RedirectResponse
    {
        try {
            $return = $this->groupScheduleRepository->delete($group_id, $subject_id);
            if (!$return)
                toastr()->error(__('You cannot delete your own account.'));
            else 
                toastr()->success(__('Record successfully deleted.'));
        } catch (\Exception $e) {
            toastr()->error(__('Something went wrong.'));  
        }
        return redirect()->back();
    }
}
