@include('admin.pages.reports.print.header')

@if(!empty($data['fullRecords']['studentName']))
    <p>{{ __('Report For Student') }} {{ $data['fullRecords']['studentName'] }} {{ __('For Group') }} {{ $data['fullRecords']['group']->name }}</p>
@endif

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
        @if ($data['fullRecords']['sessions'][0]['attendance'] != null)
            @forelse ($data['fullRecords']['sessions'] as $record)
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

@if(isset($data['gradesRecords']))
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
            @forelse ($data['gradesRecords'] as $record)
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
            @if (count($data['gradesRecords']) > 0)
                <tr>
                    <td colspan="5" style="font-weight: bold; text-align: right;">{{ __('Total') }}:</td>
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