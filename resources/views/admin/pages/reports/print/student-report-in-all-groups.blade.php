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

    <table class="table table-bordered mb-4 text-md-nowrap" style="margin-bottom: 30px;">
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
                        <td>{{ $record->students->first()?->name }}</td>
                        <td>
                            @if ($record->student_attendance->first()?->active == 1)
                                <span class="text-success">&#10004;</span>
                            @else
                                <span class="text-danger">&#10006;</span>
                            @endif
                        </td>
                        <td>
                            <span class="badge-dynamic" style="background-color: {{ $record->daily_follow_up->first()?->homeworkStatus->color ?? '' }}">
                                {{ $record->daily_follow_up->first()?->homeworkStatus->name ?? '-' }}
                            </span>
                        </td>
                        <td>
                            <span class="badge-dynamic" style="background-color: {{ $record->daily_follow_up->first()?->studentBehavior->color ?? '' }}">
                                {{ $record->daily_follow_up->first()?->studentBehavior->name ?? '-' }}
                            </span>
                        </td>
                        <td>
                            {{ $record->daily_follow_up->first()?->note ?? '' }}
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

    @if(isset($data['gradesRecords'][$groupId]))
        <table class="table table-bordered mb-10 text-md-nowrap" style="margin-bottom: 30px;">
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
                @forelse ($data['gradesRecords'][$groupId]['grades'] as $record)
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
                @if (count($data['gradesRecords'][$groupId]['grades']) > 0)
                    <tr>
                        <td colspan="3" style="font-weight: bold; text-align: right;">{{__('Total')}}:</td>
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
                <th colspan="2">{{ __('Total Grades') }}</th>
            </tr>
        </thead>
        <tbody>
            <tr>
                <td width="50%">{{ __('Total Final Grades') }}</td>
                <td width="50%">{{ $totalFinalGrades }}</td>
            </tr>
            <tr>
                <td width="50%">{{ __('Total Student Grades') }}</td>
                <td width="50%">{{ $totalStudentGrades }}</td>
            </tr>
        </tbody>
    </table>
@endif

@if(isset($data['paymentRecords']))
    <h4>{{ __('Payments') }}</h4>
    <table class="table table-bordered mg-b-0 text-md-nowrap" style="margin-bottom: 30px;">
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
            @foreach($data['paymentRecords'] as $record)
                <tr>
                    <td>{{ $record->payment_date->format('Y-m-d') }}</td>
                    <td>{{ $record->student->name }}</td>
                    <td><span class="badge" style="background-color: {{$record->payment_status->color}}">{{ $record->payment_status->name }}</span></td>
                    <td>{{ number_format($record->amount, 2) }}</td>
                    <td>{{ number_format($record->discounted, 2) }}</td>
                    <td>{{ number_format($record->paid, 2) }}</td>
                    <td>{{ number_format($record->remain, 2) }}</td>
                </tr>
            @endforeach
            <tr>
                <td colspan="3">{{__('Total')}}</td>
                <td>{{number_format($record->sum('amount'), 2)}}</td>
                <td>{{number_format($record->sum('discounted'), 2)}}</td>
                <td>{{number_format($record->sum('paid'), 2)}}</td>
                <td>{{number_format($record->sum('remain'), 2)}}</td>
            </tr>
        </tbody>
    </table>
@endif

@include('admin.pages.reports.print.footer')
