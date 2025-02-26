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
                    <option value="all" selected>{{ __('All') }}</option>
                    @foreach($filteredGroups as $group)
                        <option value="{{ $group->id }}">{{ $group->name }}</option>
                    @endforeach
                </select>
            </div>
        </div>
    </div>

    <div wire:loading wire:target="selectAcademicYear" class="text-center mg-b-20 mb-4 mt-2 w-100">
        <div class="spinner-border" role="status">
            <span class="sr-only">{{__('Loading...')}}</span>
        </div>
    </div>

    @if($selectedAcademicYearId && !$loading)
        @php
            $groups = empty($selectedGroupId) ? $filteredGroups : collect($filteredGroups)->whereIn('id', $selectedGroupId);
            $combinedStudents = [];
        @endphp

        @foreach($groups as $group)
            @php
                $groupId = $group->id;
                $groupName = $group->name;
                $studyClassName = $group->study_class->name;
                $students = $filteredStudents[$groupId] ?? [];

                foreach ($students as $student) {
                    $combinedStudents[] = [
                        'id' => $student->id,
                        'name' => $student->name,
                        'months' => $this->months,
                        'group' => $groupName,
                        'study_class' => $studyClassName,
                    ];
                }
            @endphp
        @endforeach

        @livewire('admin.sheets.print-pdf', [
            'title' => __('Transactions Sheet'),
            'view' => 'admin.pages.sheets.print.transaction-sheet',
            'data' => $combinedStudents
        ])

        @foreach($groups as $group)
            @php
                $groupId = $group->id;
                $groupName = $group->name;
                $studyClassName = $group->study_class->name;
                $students = $filteredStudents[$groupId] ?? [];
            @endphp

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
                        @foreach($students as $student)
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