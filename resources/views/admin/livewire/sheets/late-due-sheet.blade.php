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

    <div wire:loading wire:target="selectAcademicYear, selectGroup" class="text-center mg-b-20 mb-4 mt-2 w-100">
        <div class="spinner-border" role="status">
            <span class="sr-only">{{__('Loading...')}}</span>
        </div>
    </div>

    @if($selectedAcademicYearId)
        @php
            $groups = empty($selectedGroupId) ? $filteredGroups : collect($filteredGroups)->whereIn('id', $selectedGroupId);
            $combinedStudents = [];
        @endphp

        @livewire('admin.sheets.print-pdf', [
            'title' => __('Late Dues Sheet'),
            'view' => 'admin.pages.sheets.print.late-due-sheet',
            'data' => $combinedStudents
        ])

        @foreach($groups as $group)
            @php
                $groupId = $group->id;
                $groupName = $group->name;
                $studyClassName = $group->study_class->name;
                $students = $filteredStudents[$groupId] ?? [];
                $lateDues = $studentsWithLateDues[$groupId] ?? [];
            @endphp

            @if(!empty($students))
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
                            @foreach($lateDues as $index => $student)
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