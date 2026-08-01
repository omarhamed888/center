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

        <div class="mb-3 col-md-4">
            <label>{{ __('Month') }}</label>
            <select class="form-control" wire:model="selectedMonth" wire:change="selectMonth($event.target.value)">
                <option value="">{{__('Select')}}</option>
                @foreach ($billingMonths as $key => $monthName)
                    <option value="{{ $key }}">{{ __($monthName) }}</option>
                @endforeach
            </select>
        </div>
    </div>

    <div class="row">
        <div class="mb-3 col-4">
            <label>{{ __('Group Session') }}</label>
            <select class="form-control select2" wire:model="selectedSessionId" wire:change="selectSession($event.target.value)">
                <option value="" selected>{{ __('Select') }}</option>
                @foreach($groupSessions as $session)
                    <option value="{{ $session->id }}">{{ $session->session_date->format('Y-m-d H:i') }}</option>
                @endforeach
            </select>
        </div>

        <div class="col-lg-4 mg-t-20 mg-lg-t-0">
            <div class="form-group w-100" wire:ignore>
                <label class="form-label mb-2">{{__('Students')}}</label>
                <select class="form-control select2-multi" wire:model="student_id" multiple="multiple">
                    <option value="all" selected>{{ __('All') }}</option>
                    @foreach($filteredStudents as $student)
                        <option value="{{ $student->id }}">{{ $student->name }}</option>
                    @endforeach
                </select>
            </div>
        </div>

        <div class="mb-3 col-4">
            <label>{{ __('Status') }}</label>
            <select class="form-control" wire:model="attendanceStatus" wire:change="selectAttendanceStatus($event.target.value)">
                <option value="all">{{ __('All') }}</option>
                <option value="present">{{ __('Present') }}</option>
                <option value="absent">{{ __('Absent') }}</option>
            </select>
        </div>
    </div>

    <div wire:loading wire:target="selectAcademicYear, selectGroup, selectSession, selectMonth, student_id" class="text-center mg-b-20 mb-4 mt-2 w-100 no-print">
        <div class="spinner-border" role="status">
            <span class="sr-only">{{__('Loading...')}}</span>
        </div>
    </div>

    @if ($groups)
        <div class="col-12 table-responsive">
            <table class="table table-bordered mg-b-0 text-md-nowrap">
                <tr>
                    <th width="15%">{{__('Teacher')}}</th><td>{{$groups->teacher->name}}</td>
                    <th width="15%">{{__('Subject')}}</th><td>{{$groups->subject->name}}</td>
                    <th width="15%">{{__('Study Class')}}</th><td>{{$groups->study_class->name}}</td>
                </tr>
                <tr>
                    <th width="15%">{{__('Classroom')}}</th><td>{{$groups->classroom->name}}</td>
                    <th width="15%">{{__('Student Number')}}</th><td>{{$groups->student_number-$groups->remain}}</td>
                    <th width="15%">{{__('Student Remain Number')}}</th><td>{{$groups->remain}}</td>
                </tr>
                <tr>
                    <th width="15%">{{__('Academic Year')}}</th><td>{{$groups->academic_year->name}}</td>
                </tr>
            </table>
        </div>
    @endif

    @if ($attendanceRecords)
        @if($this->selectedGroupId)
            <a class="no-print btn btn-primary mb-4" href="{{ $this->exportUrl }}" target="_blank" rel="noopener">
                <i class="fas fa-print ml-2"></i>{{__('Print PDF')}}
            </a>
        @endif
        <div class="col-12 table-responsive mt-4">
            <table class="table table-bordered mg-b-0 text-md-nowrap">
                <thead>
                    <tr>
                        <th>{{ __('Session Date Time') }}</th>
                        <th>{{ __('Teacher') }}</th>
                        <th>{{ __('Subject') }}</th>
                        <th>{{ __('Name') }}</th>
                        <th>{{ __('Status') }}</th>
                    </tr>
                </thead>
                <tbody>
                    @forelse ($attendanceRecords as $record)
                        <tr>
                            <td>
                                {{ $record->session?->session_date?->format('Y-m-d H:i') ?? __('N/A') }}
                            </td>
                            <td>{{ $record->session?->teacher?->name ?? __('N/A') }}</td>
                            <td>{{ $record->session?->subject?->name ?? __('N/A') }}</td>
                            <td>{{ $record->student?->name ?? __('N/A') }}</td>
                            <td>
                                @if ($record->active == 1)
                                    <span class="text-success">&#10004;</span>
                                @else
                                    <span class="text-danger">&#10006;</span>
                                @endif
                            </td>
                        </tr>
                    @empty
                        <tr>
                            <td colspan="5" class="text-center">{{ __('No Attendance Records Found') }}</td>
                        </tr>
                    @endforelse
                </tbody>
            </table>
            <div class="mt-3">
                {{ $attendanceRecords->links() }}
            </div>
        </div>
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
                const studentIds = $(this).val();
                if (studentIds.includes('all')) {
                    @this.set('student_id', ['all']);
                } else {
                    @this.set('student_id', studentIds);
                }
            });
        }

        Livewire.on('updateSelect2Options', (options) => {
            const $select = $('.select2-multi');
            $select.empty();
            options.forEach((option) => {
                option.forEach((one) => {
                    const newOption = new Option(one.name+' ('+one.code+')', one.id, false, false);
                    $select.append(newOption).trigger('change');
                });
            });
            $select.select2('destroy');
            $select.select2();
        });
    </script>
@endpush
