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
            <label>{{ __('From Date') }}</label>
            <input type="date" class="form-control" wire:model.live="from_date" />
        </div>

        <div class="mb-3 col-4">
            <label>{{ __('To Date') }}</label>
            <input type="date" class="form-control" wire:model.live="to_date" />
        </div>

        <div class="col-lg-4 mg-t-20 mg-lg-t-0">
            <div class="form-group w-100" wire:ignore>
                <label class="form-label mb-2">{{__('Students')}}</label>
                <select class="form-control select2 js-example-basic-single" wire:change="selectStudent($event.target.value)" wire:model="student_id">
                    <option value="" selected>{{ __('Select') }}</option>
                </select>
            </div>
        </div>
    </div>
    <div wire:loading wire:target="fetchFullRecords" class="text-center mg-b-20 mb-4 mt-2 w-100 no-print">
        <div class="spinner-border" role="status">
            <span class="sr-only">{{__('Loading...')}}</span>
        </div>
    </div>
    @if($from_date && $to_date && $student_id)
        @livewire('admin.reports.print-pdf', [
            'title' => __('Student Report In All Groups'),
            'view' => 'admin.pages.reports.print.student-report-in-all-groups'/*, 
            'data' => [
                'fullRecords' => $this->fullRecords,
                'gradesRecords' => $this->gradesRecords,
                'paymentRecords' => $this->paymentRecords,
            ]*/
        ])
        @foreach($fullRecords as $groupId => $groupData)
            <div class="col-12 table-responsive mt-2">
            <table class="table table-bordered mb-3 text-md-nowrap">
                <tr>
                    <th width="15%">{{__('Group')}}</th>
                    <td>{{ $groupData['group']->name }}</td>
                    <th width="15%">{{__('Study Class')}}</th>
                    <td>{{ $groupData['group']->study_class->name }}</td>
                </tr>
                <tr>
                    <th width="15%">{{__('Teacher')}}</th>
                    <td>{{ $groupData['group']->teacher->name }}</td>
                    <th width="15%">{{__('Subject')}}</th>
                    <td>{{ $groupData['group']->subject->name }}</td>
                </tr>
                <tr>
                    <th width="15%">{{__('Attendance Days')}}</th>
                    <td>{{ $groupData['attendance_count'] }}</td>
                    <th width="15%">{{__('Absence Days')}}</th>
                    <td>{{ $groupData['absence_count'] }}</td>
                </tr>
            </table>

                <table class="table table-bordered mb-3 text-md-nowrap">
                    <thead>
                        <tr>
                            <th>{{ __('Session Date Time') }}</th>
                            <th>{{ __('Name') }}</th>
                            <th>{{ __('Attendance') }}</th>
                            <th>{{ __('Homework Status') }}</th>
                            <th>{{ __('Student Behavior') }}</th>
                            <th>{{ __('Notes') }}</th>
                        </tr>
                    </thead>
                    <tbody>
                        @forelse ($groupData['sessions'] as $record)
                            @if ($record->students->first())
                                <tr>
                                    <td>{{ $record->session_date->format('Y-m-d H:i') }}</td>
                                    <td>{{ $record->students->first()?$record->students->first()->name:'' }}</td>
                                    <td>
                                        @if ($record->student_attendance->first()?$record->student_attendance->first()->active:null == 1)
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
                                        {{ $record->daily_follow_up->first()?$record->daily_follow_up->first()->note:'' }}
                                    </td>
                                </tr>
                            @endif
                        @empty
                            <tr>
                                <td colspan="6" class="text-center">{{ __('No records to show.') }}</td>
                            </tr>
                        @endforelse
                    </tbody>
                </table>

                @if(isset($gradesRecords[$groupId]))
                <table class="table table-bordered mb-10 text-md-nowrap">
                    <thead>
                        <tr>
                            <th>{{ __('Exam Name') }}</th>
                            <th>{{ __('Date') }}</th>
                            <th>{{ __('Name') }}</th>
                            <th>{{ __('Final Grade') }}</th>
                            <th>{{ __('Grade') }}</th>
                            <th>{{ __('Value') }}</th>
                        </tr>
                    </thead>
                    <tbody>
                        @forelse ($gradesRecords[$groupId]['grades'] as $record)
                            <tr>
                                <td>{{ $record->exam_grade->exam_enrollment->name }}</td>
                                <td>{{ $record->exam_date }}</td>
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
                                <td colspan="6" style="text-align: center;">{{ __('No Grades Found') }}</td>
                            </tr>
                        @endforelse
                        @if (count($gradesRecords[$groupId]['grades']) > 0)
                            <tr>
                                <td colspan="3" style="font-weight: bold; text-align: right;">{{__('Total')}}:</td>
                                <td style="font-weight: bold;">
                                    {{ collect($gradesRecords[$groupId]['grades'])->sum('final_grade') }}
                                </td>
                                <td style="font-weight: bold;">
                                    {{ collect($gradesRecords[$groupId]['grades'])->sum('grade_value') }}
                                </td>
                                <td></td>
                            </tr>
                        @endif
                    </tbody>
                </table>
                @endif
            </div>
        @endforeach
        @php
            $totalFinalGrades = 0;
            $totalStudentGrades = 0;

            foreach ($gradesRecords as $groupId => $groupData) {
                $totalFinalGrades += collect($groupData['grades'])->sum('final_grade');
                $totalStudentGrades += collect($groupData['grades'])->sum('grade_value');
            }
        @endphp

        @if ($gradesRecords)
            <div class="col-12 table-responsive mt-4">
                <table class="table table-bordered mb-10 text-md-nowrap mt-4" style="margin-bottom: 30px;">
                    <thead>
                        <tr>
                            <th colspan="4" style="text-align: center;"><h4>{{ __('Total Grades') }}</h4></th>
                        </tr>
                    </thead>
                    <tbody>
                        <tr>
                            <th width="25%">{{ __('Total Final Grades') }}</th>
                            <td width="25%">{{ $totalFinalGrades }}</td>
                            <th width="25%">{{ __('Total Student Grades') }}</th>
                            <td width="25%">{{ $totalStudentGrades }}</td>
                        </tr>
                    </tbody>
                </table>
            </div>
        @endif
    
        @if (isset($paymentRecords) && count($paymentRecords) > 0)
            <div class="col-12 table-responsive mt-4">
                <h4>{{ __('Payments') }}</h4>
                <table class="table table-bordered mg-b-0 text-md-nowrap">
                    <thead>
                        <tr>
                            <th>{{ __('Payment Date') }}</th>
                            <th>{{ __('Student Name') }}</th>
                            <th>{{ __('Status') }}</th>
                            <th>{{ __('Amount') }}</th>
                            <th>{{ __('Discounted') }}</th>
                            <th>{{ __('Paid') }}</th>
                            <th>{{ __('Remain') }}</th>
                        </tr>
                    </thead>
                    <tbody>
                    @forelse ($paymentRecords as $record)
                        <tr>
                            <td>{{ $record->payment_date->format('Y-m-d') }}</td>
                            <td>{{ $record->student->name }}</td>
                            <td><span class="badge" style="background-color: {{$record->payment_status->color}}">{{ $record->payment_status->name }}</span></td>
                            <td>{{ number_format($record->amount, 2) }}</td>
                            <td>{{ number_format($record->discounted, 2) }}</td>
                            <td>{{ number_format($record->paid, 2) }}</td>
                            <td>{{ number_format($record->remain, 2) }}</td>
                        </tr>
                    @empty
                        <tr>
                            <td colspan="7" class="text-center">{{ __('No records to show.') }}</td>
                        </tr>
                    @endforelse
                    @if($paymentRecords->isNotEmpty())
                        <tr>
                            <td colspan="3" class="text-right"><strong>{{ __('Total') }}</strong></td>
                            <td><strong>{{ number_format($paymentRecords->sum('amount'), 2) }}</strong></td>
                            <td><strong>{{ number_format($paymentRecords->sum('discounted'), 2) }}</strong></td>
                            <td><strong>{{ number_format($paymentRecords->sum('paid'), 2) }}</strong></td>
                            <td><strong>{{ number_format($paymentRecords->sum('remain'), 2) }}</strong></td>
                        </tr>
                    @endif
                </tbody>
                </table>
            </div>
        @endif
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
            if (studentId) {
                @this.set('student_id', studentId);
                @this.call('fetchFullRecords');
                @this.call('fetchGrades');
                @this.call('fetchPaymentRecords');
            }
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
