@include('admin.pages.reports.print.header')

@if(!empty($data['fullRecords']['studentName']))
    <p>{{__('Report For Student')}} {{ $data['fullRecords']['studentName'] }} {{__('For Group')}} {{ $data['fullRecords']['group']->name }}</p>
@endif

    <table class="table table-bordered mb-3 text-md-nowrap" style="margin-bottom: 30px;">
        <tr>
            <th width="15%">{{__('Group')}}</th>
            <td>{{ $data['fullRecords']['group']->name }}</td>
            <th width="15%">{{__('Study Class')}}</th>
            <td>{{ $data['fullRecords']['group']->study_class->name }}</td>
        </tr>
        <tr>
            <th width="15%">{{__('Teacher')}}</th>
            <td>{{ $data['fullRecords']['group']->teacher->name }}</td>
            <th width="15%">{{__('Subject')}}</th>
            <td>{{ $data['fullRecords']['group']->subject->name }}</td>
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
            @forelse ($data['fullRecords']['sessions'] as $record)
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
            @empty
                <tr>
                    <td colspan="6" class="text-center">{{ __('No records to show.') }}</td>
                </tr>
            @endforelse
        </tbody>
    </table>

    @if(isset($data['gradesRecords']))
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
                @forelse ($data['gradesRecords'] as $record)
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
                @if (count($data['gradesRecords']) > 0)
                    <tr>
                        <td colspan="3" style="font-weight: bold; text-align: right;">{{__('Total')}}:</td>
                        <td style="font-weight: bold;">
                            {{ collect($data['gradesRecords'])->sum('final_grade') }}
                        </td>
                        <td style="font-weight: bold;">
                            {{ collect($data['gradesRecords'])->sum('grade_value') }}
                        </td>
                        <td></td>
                    </tr>
                @endif
            </tbody>
        </table>
    @endif

@include('admin.pages.reports.print.footer')
