@include('admin.pages.reports.print.header')

@if($sessions->count() > 0)
    <h4>{{ __('Group Sessions') }}</h4>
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
            @foreach ($sessions as $session)
                <tr>
                    <td>{{ $session['session_date']->format('Y-m-d H:i') }}</td>
                    <td>{{ $session['teacher']?->name ?? '-' }}</td>
                    <td>{{ $session['subject']?->name ?? '-' }}</td>
                    <td>{{ $session['student']?->name ?? '-' }}</td>
                    <td>
                        @if ($session['attendance']?->active == 1)
                            <span class="text-success">&#10004;</span>
                        @else
                            <span class="text-danger">&#10006;</span>
                        @endif
                    </td>
                    <td>
                        <span class="badge-dynamic" style="background-color: {{ $session['daily_follow_up']?->homeworkStatus->color ?? '' }}; font-weight: bold;">
                            {{ $session['daily_follow_up']?->homeworkStatus->name ?? '-' }}
                        </span>
                    </td>
                    <td>
                        <span class="badge-dynamic" style="background-color: {{ $session['daily_follow_up']?->studentBehavior->color ?? '' }}; font-weight: bold;">
                            {{ $session['daily_follow_up']?->studentBehavior->name ?? '-' }}
                        </span>
                    </td>
                    <td>
                        <span class="badge-dynamic" style="background-color: {{ $session['daily_follow_up']?->dailyStudy->color ?? '' }}; font-weight: bold;">
                            {{ $session['daily_follow_up']?->dailyStudy->name ?? '-' }}
                        </span>
                    </td>
                </tr>
            @endforeach
        </tbody>
    </table>
@endif

@if($grades->count() > 0)
    <h4>{{ __('Exam Grades') }}</h4>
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
            @foreach ($grades as $record)
                <tr>
                    <td>{{ $record->exam_grade?->exam_enrollment?->name ?? '-' }}</td>
                    <td>{{ $record->exam_date }}</td>
                    <td>{{ $record->exam_grade?->exam_enrollment?->teacher?->name ?? '-' }}</td>
                    <td>{{ $record->exam_grade?->exam_enrollment?->subject?->name ?? '-' }}</td>
                    <td>{{ $record->student?->name ?? '-' }}</td>
                    <td>{{ $record->exam_grade?->exam_enrollment?->final_grade ?? '-' }}</td>
                    <td>{{ $record->exam_grade->grade ?? '-'}}</td>
                    <td>
                        <span class="badge-dynamic" style="background-color: {{ $record->grade_color }}; font-weight: bold;">
                            {{ $record->grade_name }}
                        </span>
                    </td>
                </tr>
            @endforeach
            <tr>
                <td colspan="5" style="font-weight: bold; text-align: right;">{{__('Total')}}:</td>
                <td style="font-weight: bold;">
                    {{ $grades->sum(function ($record) {
                        $finalGrade = $record->exam_grade?->exam_enrollment?->final_grade;
                        return is_numeric($finalGrade) ? $finalGrade : 0;
                    }) }}
                </td>
                <td style="font-weight: bold;">
                    {{ $grades->sum('grade_value') }}
                </td>
                <td></td>
            </tr>
        </tbody>
    </table>
@endif

@include('admin.pages.reports.print.footer')
