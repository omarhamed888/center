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
            'title' => __('Exam Grades Sheet'),
            'view' => 'admin.pages.sheets.print.exam-grades-sheet',
            'data' => collect($filteredStudents)->map(function ($student) {
                return [
                    'id' => $student->id,
                    'name' => $student->name,
                    'exams' => $this->examNames,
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
        @if(count($examNames) > 0)
            <div class="table-responsive mt-2">
                <table class="table table-bordered">
                    <thead>
                        <tr>
                            <th>{{ __('Student Name') }}</th>
                            @foreach($examNames as $examName)
                                <th>{{ $examName }}</th>
                            @endforeach
                        </tr>
                    </thead>
                    <tbody>
                        @foreach($filteredStudents as $student)
                            <tr>
                                <td>{{ $student->name }}</td>
                                @foreach($examNames as $examName)
                                    <td></td>
                                @endforeach
                            </tr>
                        @endforeach
                    </tbody>
                </table>
            </div>
        @else
            <div class="alert alert-info mt-3 text-center">
                {{ __('No records to show.') }}
            </div>
        @endif
    @endif
</div>