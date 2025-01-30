@include('admin.pages.reports.print.header')

@if(!empty($data['fullRecords']))
    @foreach($data['fullRecords'] as $groupId => $groupData)
        @if($loop->first)
            <p>{{__('Report For Student')}} {{ $groupData['studentName'] }} {{__('During The Period From')}} {{ $groupData['fromDate'] }} {{__('To')}} {{ $groupData['toDate'] }}</p>
        @endif
    @endforeach
@endif

@foreach($data['fullRecords'] as $groupId => $groupData)
    <h4>{{ $groupData['group']->name }}</h4>

    <table class="table table-bordered mb-3 text-md-nowrap" style="margin-bottom: 30px;">
        <tr>
            <th width="15%">{{__('Group')}}</th>
            <td>{{ $groupData['group']->name }}</td>
            <th width="15%">{{__('Study Class')}}</th>
            <td>{{ $groupData['group']->study_class->name }}</td>
        </tr>
        <tr>
            <th width="15%">{{__('Attendance Days')}}</th>
            <td>{{ $groupData['attendance_count'] }}</td>
            <th width="15%">{{__('Absence Days')}}</th>
            <td>{{ $groupData['absence_count'] }}</td>
        </tr>
    </table>

    <table class="table table-bordered mb-4 text-md-nowrap" style="margin-bottom: 30px;">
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
            @if (!empty($groupData['sessions']) && isset($groupData['sessions'][0]) && $groupData['sessions'][0]['attendance'] != null)
                @forelse ($groupData['sessions'] as $record)
                    <tr>
                        <td>{{ $record['session_date']->format('Y-m-d H:i') }}</td>
                        <td>{{ $record['teacher']->name }}</td>
                        <td>{{ $record['subject']->name }}</td>
                        <td>{{ $record['student']->name }}</td>
                        <td>
                            @if ($record['attendance']?->active == 1)
                                <span class="text-success">&#10004;</span>
                            @else
                                <span class="text-danger">&#10006;</span>
                            @endif
                        </td>
                        <td>
                            <span class="badge-dynamic" style="background-color: {{ $record['daily_follow_up']?->homeworkStatus->color ?? '' }}">
                                {{ $record['daily_follow_up']?->homeworkStatus->name ?? '-' }}
                            </span>
                        </td>
                        <td>
                            <span class="badge-dynamic" style="background-color: {{ $record['daily_follow_up']?->studentBehavior->color ?? '' }}">
                                {{ $record['daily_follow_up']?->studentBehavior->name ?? '-' }}
                            </span>
                        </td>
                        <td>
                            {{ $record['daily_follow_up']?->note ?? '-' }}
                        </td>
                    </tr>
                @empty
                    <tr>
                        <td colspan="8" class="text-center">{{ __('No records to show.') }}</td>
                    </tr>
                @endforelse
            @else
                <tr>
                    <td colspan="8" class="text-center">{{ __('No records to show.') }}</td>
                </tr>
            @endif
        </tbody>
    </table>

    @if(isset($data['gradesRecords'][$groupId]))
        <table class="table table-bordered mb-10 text-md-nowrap" style="margin-bottom: 30px;">
            <thead>
                <tr>
                    <th>{{ __('Exam Name') }}</th>
                    <th>{{ __('Date') }}</th>
                    <th>{{ __('Teacher') }}</th>
                    <th>{{ __('Subject') }}</th>
                    <th>{{ __('Name') }}</th>
                    <th>{{ __('Final Grade') }}</th>
                    <th>{{ __('Grade') }}</th>
                    <th>{{ __('Value') }}</th>
                </tr>
            </thead>
            <tbody>
                @forelse ($data['gradesRecords'][$groupId]['grades'] as $record)
                    <tr>
                        <td>{{ $record->exam_grade->exam_enrollment->name }}</td>
                        <td>{{ $record->exam_date }}</td>
                        <td>{{ $record->teacher_name }}</td>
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
                        <td colspan="8" style="text-align: center;">{{ __('No Grades Found') }}</td>
                    </tr>
                @endforelse
                @if (count($data['gradesRecords'][$groupId]['grades']) > 0)
                    <tr>
                        <td colspan="5" style="font-weight: bold; text-align: right;">{{__('Total')}}:</td>
                        <td style="font-weight: bold;">
                            {{ collect($data['gradesRecords'][$groupId]['grades'])->sum('final_grade') }}
                        </td>
                        <td style="font-weight: bold;">
                            {{ collect($data['gradesRecords'][$groupId]['grades'])->sum('grade_value') }}
                        </td>
                        <td></td>
                    </tr>
                @endif
            </tbody>
        </table>
    @endif
@endforeach

@if(isset($data['gradesRecords']))
    @php
        $totalFinalGrades = 0;
        $totalStudentGrades = 0;

        foreach ($data['gradesRecords'] as $groupId => $groupData) {
            $totalFinalGrades += collect($groupData['grades'])->sum('final_grade');
            $totalStudentGrades += collect($groupData['grades'])->sum('grade_value');
        }
    @endphp

    <table class="table table-bordered mb-4 text-md-nowrap" style="margin-bottom: 30px;">
        <thead>
            <tr>
                <th colspan="4">{{ __('Total Grades') }}</th>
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
@endif

@if(isset($data['paymentRecords']))
    <div class="col-12 table-responsive mt-4">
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
                @if (isset($data['paymentRecords']) && count($data['paymentRecords']) > 0)
                    @forelse ($data['paymentRecords'] as $record)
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
                    @if($data['paymentRecords']->isNotEmpty())
                        <tr>
                            <td colspan="3" class="text-right"><strong>{{ __('Total') }}</strong></td>
                            <td><strong>{{ number_format($data['paymentRecords']->sum('amount'), 2) }}</strong></td>
                            <td><strong>{{ number_format($data['paymentRecords']->sum('discounted'), 2) }}</strong></td>
                            <td><strong>{{ number_format($data['paymentRecords']->sum('paid'), 2) }}</strong></td>
                            <td><strong>{{ number_format($data['paymentRecords']->sum('remain'), 2) }}</strong></td>
                        </tr>
                    @endif
                @else
                    <tr>
                        <td colspan="7" class="text-center">{{ __('No records to show.') }}</td>
                    </tr>
                @endif
            </tbody>
        </table>
    </div>
@endif

@include('admin.pages.reports.print.footer')