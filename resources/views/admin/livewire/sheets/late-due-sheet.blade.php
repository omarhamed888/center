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
            'title' => __('Late Dues Sheet'),
            'view' => 'admin.pages.sheets.print.late-due-sheet',
            'data' => collect($filteredStudents)->map(function ($student) {
                return [
                    'id' => $student->id,
                    'name' => $student->name,
                    'group' => $this->groupName,
                    'study_class' => $this->studyClassName,
                    'studentsWithLateDues' => $this->studentsWithLateDues,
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
                        <th>#</th>
                        <th>{{ __('Student Name') }}</th>
                        <th>{{ __('Late Due Months') }}</th>
                        <th>{{ __('Total Late Due') }}</th>
                    </tr>
                </thead>
                <tbody>
                    @foreach($studentsWithLateDues as $index => $student)
                        <tr>
                            <td>{{ $index + 1 }}</td>
                            <td>{{ $student['name'] }}</td>
                            <td>
                                <ul>
                                    @foreach($student['late_due_months'] as $month => $amount)
                                        <li>{{ __($month) }}</li>
                                    @endforeach
                                </ul>
                            </td>
                            <td>{{ $student['total_late_due'] }}</td>
                        </tr>
                    @endforeach
                </tbody>
            </table>
        </div>
    @endif
</div>