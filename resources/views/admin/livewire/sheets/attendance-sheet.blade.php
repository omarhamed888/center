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
            <label>{{ __('Month') }}</label>
            <select class="form-control" wire:model="selectedMonth" wire:change="selectMonth($event.target.value)">
                <option value="" selected>{{ __('Select') }}</option>
                @foreach($months as $month)
                    <option value="{{ $month }}">{{ trans(\Carbon\Carbon::createFromFormat('m', $month)->format('F')) }}</option>
                @endforeach
            </select>
        </div>

        <div class="col-lg-4 mg-t-20 mg-lg-t-0">
            <div class="form-group w-100" wire:ignore>
                <label class="form-label mb-2">{{__('Groups')}}</label>
                <select class="form-control select2-multi" wire:model="selectedGroupId" multiple="multiple">
                    @foreach($filteredGroups as $group)
                        <option value="{{ $group->id }}">{{ $group->name }}</option>
                    @endforeach
                </select>
            </div>
        </div>
    </div>

    @if($selectedAcademicYearId && $selectedMonth)
        @livewire('admin.reports.print-pdf', [
            'title' => __('Attendance Sheet'),
            'view' => 'admin.pages.sheets.print.attendance-sheet',
            'data' => collect($filteredStudents)->map(function ($students, $groupId) {
                return collect($students)->map(function ($student) use ($groupId) {
                    $group = $this->filteredGroups->firstWhere('id', $groupId);
                    $studyClassName = $group->study_class->name;
                    $groupName = $group->name;

                    return [
                        'id' => $student->id,
                        'name' => $student->name,
                        'group' => $groupName,
                        'study_class' => $studyClassName,
                        'month' => $this->selectedMonthName,
                    ];
                });
            })->flatten(1)->toArray()
        ])
        @foreach($filteredGroups as $group)
            @if(empty($selectedGroupId) || in_array('all', $selectedGroupId) || in_array($group->id, $selectedGroupId))
                <div class="mt-4">
                    <div class="mt-2 d-flex justify-content-center">
                        <p class="mx-3">{{ __('Study Class') }}: {{ $group->study_class->name }}</p>
                        <p class="mx-3">{{ __('Group') }}: {{ $group->name }}</p>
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
                                @if(isset($filteredStudents[$group->id]) && $filteredStudents[$group->id]->count() > 0)
                                    @foreach($filteredStudents[$group->id] as $student)
                                        <tr>
                                            <td>{{ $student->name }}</td>
                                            @for($i = 1; $i <= 24; $i++)
                                                <td></td>
                                            @endfor
                                        </tr>
                                    @endforeach
                                @endif
                            </tbody>
                        </table>
                    </div>
                </div>
            @endif
        @endforeach
    @endif
</div>

@push('js')
    <script type="text/javascript">
        function initSelect2Drop() {
            $('.select2-multi').select2({
                language: "{{ app()->getLocale() }}",
                dir: "{{ session()->get('rtl', 1)?'rtl':'ltr' }}",
                placeholder: "{{ __('Search...') }}",
            });

            $('.select2-multi').on('change', function (e) {
                const groupIds = $(this).val();
                if (groupIds.includes('all')) {
                    @this.set('selectedGroupId', ['all']);
                } else {
                    @this.set('selectedGroupId', groupIds);
                }
                @this.call('selectGroup', groupIds);
            });
        }

        Livewire.on('updateSelect2Options', (options) => {
            const $select = $('.select2-multi');
            $select.empty();
            options.forEach((option) => {
                option.forEach((one) => {
                    const newOption = new Option(one.name, one.id, false, false);
                    $select.append(newOption).trigger('change');
                });
            });
            $select.select2('destroy');
            $select.select2();
        });
    </script>
@endpush
