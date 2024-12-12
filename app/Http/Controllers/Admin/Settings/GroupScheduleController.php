<?php

namespace App\Http\Controllers\Admin\Settings;

use App\Http\Requests\Settings\GroupScheduleRequest;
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
                ->addColumn('actions', 'admin.pages.group-schedules.partials.actions')
                ->rawColumns(['actions'])
                ->make(true);
        }
        return view('admin.pages.group-schedules.index');
    }

    /**
     * Show the form for creating a new resource.
     */
    public function create(): View
    {
        return view('admin.pages.group-schedules.create');
    }

    /**
     * Store a newly created resource in storage.
     */
    public function store(GroupScheduleRequest $request): RedirectResponse
    {
        dd($request);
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
            return redirect()->route(auth()->getDefaultDriver().'.grades.create');
        } elseif ($request->save == 'close') {
            return redirect()->route(auth()->getDefaultDriver().'.grades.index');
        }

        return redirect()->route(auth()->getDefaultDriver().'.grades.edit', $record);
    }

    /**
     * Show the form for editing the specified resource.
     */
    public function edit($id): View
    {
        return view('admin.pages.grade-system.edit', compact('id'));
    }

    /**
     * Update the specified resource in storage.
     */
    public function update(GradesRequest $request, $grade): RedirectResponse
    {
        try {
            $record = $this->groupScheduleRepository->update($grade, $request->validated());
            if ($record)
                toastr()->success(__('Record successfully updated.'));
            else
                return redirect()->back();  
        } catch (\Exception $e) {
            dd($e->getMessage());
            toastr()->error(__('Something went wrong.'));  
        }
        if ($request->save == 'new') {
            return redirect()->route(auth()->getDefaultDriver().'.grades.create');
        } elseif ($request->save == 'close') {
            return redirect()->route(auth()->getDefaultDriver().'.grades.index');
        }

        return redirect()->route(auth()->getDefaultDriver().'.grades.edit', $record);
    }

    /**
     * Remove the specified resource from storage.
     */
    public function destroy($id): RedirectResponse
    {
        try {
            $return = $this->groupScheduleRepository->delete($id);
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
