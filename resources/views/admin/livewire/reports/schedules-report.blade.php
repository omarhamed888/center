<div>
    <div class="row mt-3">
        <div class="mb-3 col-4">
            <label>{{ __('Academic Year') }}</label>
            <select class="form-control" wire:model="selectedAcademicYearId" wire:change="selectAcademicYear($event.target.value)">
                <option value="">{{ __('Select Academic Year') }}</option>
                @foreach($academicYears as $academicYear)
                    <option value="{{ $academicYear->id }}">{{ $academicYear->name }}</option>
                @endforeach
            </select>
        </div>
        
        <div class="mb-3 col-4">
            <label>{{ __('Group') }}</label>
            <select class="form-control" wire:model="selectedGroupId" wire:change="selectGroup($event.target.value)">
                <option value="">{{ __('Select Group') }}</option>
                @foreach($filteredGroups as $group)
                    <option value="{{ $group->id }}">{{ $group->name }}</option>
                @endforeach
            </select>
        </div>
    </div>

    <div wire:loading wire:target="selectAcademicYear, selectGroup" class="text-center mg-b-20 mb-4 mt-2 w-100 no-print">
        <div class="spinner-border" role="status">
            <span class="sr-only">{{ __('Loading...') }}</span>
        </div>
    </div>

    @if($selectedAcademicYearId)
        @if(!empty($schedulesData))
            @livewire('admin.reports.print-group-pdf', [
                'title' => __('Schedules Report'), 
                'view' => 'admin.pages.reports.print.schedules',
                'data' => $schedulesData
            ])
        @endif

        <div class="table-responsive mt-4">
            <table class="table table-bordered">
                <thead>
                    <tr>
                        <th>{{ __('Group') }}</th>
                        <th>{{ __('Classroom') }}</th>
                        <th>{{ __('Subject') }}</th>
                        <th>{{ __('Day') }}</th>
                        <th>{{ __('From') }}</th>
                        <th>{{ __('To') }}</th>
                    </tr>
                </thead>
                <tbody>
                    @forelse ($schedules as $schedule)
                        <tr>
                            <td>{{ $schedule->group?->name ?? '-' }}</td>
                            <td>{{ $schedule->group?->classroom?->name ?? '-' }}</td>
                            <td>{{ $schedule->subject?->name ?? '-' }}</td>
                            <td>{{ __(WEEK_DAYES[$schedule->day_of_week] ?? 'Unknown') }}</td>
                            <td>{{ $schedule->start_time }}</td>
                            <td>{{ $schedule->end_time }}</td>
                        </tr>
                    @empty
                        <tr>
                            <td colspan="6" class="text-center">{{ __('No schedules found') }}</td>
                        </tr>
                    @endforelse
                </tbody>
            </table>
        </div>

        @if($schedules->hasPages())
            <div class="mt-3">
                {{ $schedules->links() }}
            </div>
        @endif
    @endif
</div>
