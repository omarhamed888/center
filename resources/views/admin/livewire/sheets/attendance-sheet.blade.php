<div x-data x-init="$nextTick(() => initSelect2Drop());">
    <div class="row mt-3">
        <div class="mb-3 col-4">
            <label>{{ __('Academic Years') }}</label>
            <select class="form-control" wire:model="selectedAcademicYearId" wire:change="selectAcademicYear($event.target.value)">
                <option value="" selected>{{ __('Select Academic Year') }}</option>
                @foreach($academicYears as $academicYear)
                    <option value="{{ $academicYear->id }}">{{ $academicYear->name }}</option>
                @endforeach
            </select>
        </div>

        <div class="mb-3 col-4">
            <label>{{ __('Groups') }}</label>
            <select class="form-control select2" wire:model="selectedGroupId" wire:change="selectGroup($event.target.value)">
                <option value="all" selected>{{ __('Select Group') }}</option>
                @foreach($filteredGroups as $group)
                    <option value="{{ $group->id }}">{{ $group->name }}</option>
                @endforeach
            </select>
        </div>

        <div class="mb-3 col-4">
            <label>{{ __('Month') }}</label>
            <select class="form-control" wire:model="selectedMonth" wire:change="selectMonth($event.target.value)">
                <option value="" selected>{{ __('Select') }}</option>
                @foreach($months as $month)
                    <option value="{{ $month }}">{{ trans(\Carbon\Carbon::createFromFormat('m', $month)->format('F')) }}</option>
                @endforeach
            </select>
        </div>
    </div>

    @if($selectedAcademicYearId && $selectedGroupId && $selectedMonth)
        @livewire('admin.reports.print-pdf', [
            'title' => __('Attendance Sheet'),
            'view' => 'admin.pages.sheets.print.attendance-sheet',
            'data' => collect($filteredStudents)->map(function ($student) {
                return [
                    'id' => $student->id,
                    'name' => $student->name,
                    'group' => $this->groupName,
                    'study_class' => $this->studyClassName,
                    'month' => $this->selectedMonthName,
                ];
            })->toArray()
        ])
        <div class="mt-2 d-flex justify-content-center">
            <p class="mx-3">{{ __('Study Class') }}: {{ $studyClassName }}</p>
            <p class="mx-3">{{ __('Group') }}: {{ $groupName }}</p>
            <p class="mx-3">{{ __('Month') }}: {{ __($selectedMonthName) }}</p>
        </div>

        <div class="table-responsive mt-2">
            <table class="table table-bordered">
                <thead>
                    <tr>
                        <th>{{ __('Student Name') }}</th>
                        @for($i = 1; $i <= 24; $i++)
                            <th></th>
                        @endfor
                    </tr>
                </thead>
                <tbody>
                    @foreach($filteredStudents as $student)
                        <tr>
                            <td>{{ $student->name }}</td>
                            @for($i = 1; $i <= 24; $i++)
                                <td></td>
                            @endfor
                        </tr>
                    @endforeach
                </tbody>
            </table>
        </div>
    @endif
</div>