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
    </div>

    @if($selectedAcademicYearId && $selectedGroupId)
        @livewire('admin.reports.print-pdf', [
            'title' => __('Transactions Sheet'),
            'view' => 'admin.pages.sheets.print.transaction-sheet',
            'data' => collect($filteredStudents)->map(function ($student) {
                return [
                    'id' => $student->id,
                    'name' => $student->name,
                    'months' => $this->months,
                    'group' => $this->groupName,
                    'study_class' => $this->studyClassName,
                ];
            })->toArray()
        ])
        <div class="mt-2 d-flex justify-content-center">
            <p class="mx-3">{{ __('Study Class') }}: {{ $studyClassName }}</p>
            <p class="mx-3">{{ __('Group') }}: {{ $groupName }}</p>
        </div>

        <div class="table-responsive mt-2">
            <table class="table table-bordered">
                <thead>
                    <tr>
                        <th>{{ __('Student Name') }}</th>
                        @foreach($months as $month)
                            <th>{{ trans(\Carbon\Carbon::createFromFormat('m', $month)->format('F')) }}</th>
                        @endforeach
                    </tr>
                </thead>
                <tbody>
                    @foreach($filteredStudents as $student)
                        <tr>
                            <td>{{ $student->name }}</td>
                            @foreach($months as $month)
                                <td></td>
                            @endforeach
                        </tr>
                    @endforeach
                </tbody>
            </table>
        </div>
    @endif
</div>