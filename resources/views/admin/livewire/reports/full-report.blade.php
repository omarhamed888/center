@push('css')
    <style type="text/css">
        .badge-dynamic {
            padding: 3px 8px;
            border-radius: 3px;
        }
    </style>
@endpush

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
                <option value="" selected>{{ __('Select Group') }}</option>
                @foreach($filteredGroups as $group)
                    <option value="{{ $group->id }}">{{ $group->name }}</option>
                @endforeach
            </select>
        </div>

        <div class="col-lg-4 mg-t-20 mg-lg-t-0">
            <div class="form-group w-100" wire:ignore>
                <label class="form-label mb-2">{{__('Students')}}</label>
                <select class="form-control select2 js-example-basic-single" wire:model="student_id">
                    <option value="" selected>{{ __('Select') }}</option>
                </select>
            </div>
        </div>
    </div>

    @if ($fullRecords)
        <button class="no-print btn btn-primary" wire:click="generatePdf"><i class="fas fa-print ml-2"></i>{{__('Print PDF')}}</button>
        <div class="col-12 table-responsive mt-4">
            <table class="table table-bordered mg-b-0 text-md-nowrap">
                <thead>
                    <tr>
                        <th>{{ __('Session Date Time') }}</th>
                        <th>{{ __('Teacher') }}</th>
                        <th>{{ __('Subject') }}</th>
                        <th>{{ __('Name') }}</th>
                        <th>{{ __('Attendance') }}</th>
                        <th>{{ __('Homework Status') }}</th>
                        <th>{{ __('Student Behavior') }}</th>
                        <th>{{ __('Notes') }}</th>
                    </tr>
                </thead>
                <tbody>
                    @if ($fullRecords['sessions']->isNotEmpty())
                        @foreach ($fullRecords['sessions'] as $record)
                            <tr>
                                <td>{{ $record->session_date->format('Y-m-d H:i') }}</td>
                                <td>{{ $record->teacher->name }}</td>
                                <td>{{ $record->subject->name }}</td>
                                <td>{{ $record->students->first()->name }}</td>
                                <td>
                                    @if ($record->student_attendance->first()->active == 1)
                                        <span class="text-success">&#10004;</span>
                                    @else
                                        <span class="text-danger">&#10006;</span>
                                    @endif
                                </td>
                                <td>
                                    <span class="badge-dynamic" style="background-color: {{ $record->daily_follow_up->first()?$record->daily_follow_up->first()->homeworkStatus->color:'' }}">
                                        {{  $record->daily_follow_up->first()?$record->daily_follow_up->first()->homeworkStatus->name:'-' }}
                                    </span>
                                </td>
                                <td>
                                    <span class="badge-dynamic" style="background-color: {{ $record->daily_follow_up->first()?$record->daily_follow_up->first()->studentBehavior->color:'' }}">
                                        {{ $record->daily_follow_up->first()?$record->daily_follow_up->first()->studentBehavior->name:'-' }}
                                    </span>
                                </td>
                                <td>
                                    {{ $record->daily_follow_up->first()?$record->daily_follow_up->first()->note:'-' }}
                                </td>
                            </tr>
                        @endforeach
                    @else
                        <tr>
                            <td colspan="6" class="text-center">{{ __('No records to show.') }}</td>
                        </tr>
                    @endif
                </tbody>
            </table>
        </div>
    @endif
    @if ($gradesRecords)
        <div class="col-12 table-responsive mt-4">
            <table class="table table-bordered mg-b-0 text-md-nowrap">
                <thead>
                    <tr>
                        <th>{{ __('Exam Name') }}</th>
                        <th>{{ __('Date') }}</th>
                        <th>{{ __('Subject') }}</th>
                        <th>{{ __('Name') }}</th>
                        <th>{{ __('Final Grade') }}</th>
                        <th>{{ __('Grade') }}</th>
                        <th>{{ __('Value') }}</th>
                    </tr>
                </thead>
                <tbody>
                    @forelse ($gradesRecords as $record)
                        <tr>
                            <td>{{ $record->exam_grade->exam_enrollment->name }}</td>
                            <td>{{ $record->exam_date }}</td>
                            <td>{{ $record->subject_name }}</td>
                            <td>{{ $record->student->name }}</td>
                            <td>{{ $record->final_grade }}</td>
                            <td>{{ $record->exam_grade->grade }}</td>
                            <td>
                                <span class="badge-dynamic" style="background-color: {{ $record->grade_color }}">
                                    {{ $record->grade_name }}
                                </span>
                            </td>
                        </tr>
                    @empty
                        <tr>
                            <td colspan="7" style="text-align: center;">{{ __('No Grades Found') }}</td>
                        </tr>
                    @endforelse
                    @if (count($gradesRecords) > 0)
                        <tr>
                            <td colspan="4" style="font-weight: bold; text-align: right;">{{__('Total')}}:</td>
                            <td style="font-weight: bold;">
                                {{ collect($gradesRecords)->sum('final_grade') }}
                            </td>
                            <td style="font-weight: bold;">
                                {{ collect($gradesRecords)->sum('grade_value') }}
                            </td>
                            <td></td>
                        </tr>
                    @endif
                </tbody>
            </table>
        </div>
    @endif
</div>

@push('js')
    <script type="text/javascript">
        function initSelect2Drop() {
            $('.js-example-basic-single').select2({
                language: "{{ app()->getLocale() }}",
                dir: "{{ session()->get('rtl', 1)?'rtl':'ltr' }}"
            });
        }
        $('.js-example-basic-single').on('change', function (e) {
            const studentId = e.target.value;
            @this.set('student_id', studentId);
            @this.call('fetchFullRecords');
            @this.call('fetchGrades');
        });
        Livewire.on('updateSelect2Options', (options) => {
            const $select = $('.js-example-basic-single');
            $select.empty();
            $select.append('<option value="" selected>{{__("Select")}}</option>');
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
