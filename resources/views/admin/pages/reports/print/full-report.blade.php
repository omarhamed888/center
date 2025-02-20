@include('admin.pages.reports.print.header')

@foreach ($data['fullRecords'] as $studentId => $studentRecords)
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
            @foreach ($studentRecords[0]['sessions'] as $session)
                <tr>
                    <td>{{ $session['session_date']->format('Y-m-d H:i') }}</td>
                    <td>{{ $session['teacher']->name }}</td>
                    <td>{{ $session['subject']->name }}</td>
                    <td>{{ $session['student']->name }}</td>
                    <td>
                        @if ($session['attendance']?->active == 1)
                            <span class="text-success">&#10004;</span>
                        @else
                            <span class="text-danger">&#10006;</span>
                        @endif
                    </td>
                    <td>
                        <span class="badge-dynamic" style="background-color: {{ $session['daily_follow_up']?->homeworkStatus->color ?? '' }}">
                            {{ $session['daily_follow_up']?->homeworkStatus->name ?? '-' }}
                        </span>
                    </td>
                    <td>
                        <span class="badge-dynamic" style="background-color: {{ $session['daily_follow_up']?->studentBehavior->color ?? '' }}">
                            {{ $session['daily_follow_up']?->studentBehavior->name ?? '-' }}
                        </span>
                    </td>
                    <td>
                        {{ $session['daily_follow_up']?->note ?? '-' }}
                    </td>
                </tr>
            @endforeach
        </tbody>
    </table>

    @if (isset($data['gradesRecords']))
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
                @forelse ($data['gradesRecords']->where('student.id', $studentId) as $record)
                    <tr>
                        <td>{{ $record->exam_grade->exam_enrollment->name }}</td>
                        <td>{{ $record->exam_date }}</td>
                        <td>{{ $record->exam_grade->exam_enrollment->teacher->name }}</td>
                        <td>{{ $record->exam_grade->exam_enrollment->subject->name }}</td>
                        <td>{{ $record->student->name }}</td>
                        <td>{{ $record->exam_grade->exam_enrollment->final_grade }}</td>
                        <td>{{ $record->exam_grade->grade ?? '-'}}</td>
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
                <tr>
                    <td colspan="5" style="font-weight: bold; text-align: right;">{{__('Total')}}:</td>
                    <td style="font-weight: bold;">
                        {{ collect($data['gradesRecords'])->sum(function ($record) {
                            return is_numeric($record->exam_grade->exam_enrollment->final_grade) ? $record->exam_grade->exam_enrollment->final_grade : 0;
                        }) }}
                    </td>
                    <td style="font-weight: bold;">
                        {{ collect($data['gradesRecords'])->sum('grade_value') }}
                    </td>
                    <td></td>
                </tr>
            </tbody>
        </table>
    @endif
@endforeach

@include('admin.pages.reports.print.footer')