@include('admin.pages.reports.print.header')

<table>
    <thead>
        <tr>
            <th>{{ __('Exam Name') }}</th>
            <th>{{ __('Date') }}</th>
            <th>{{ __('Teacher') }}</th>
            <th>{{ __('Subject') }}</th>
            <th>{{ __('Name') }}</th>
            <th>{{ __('Grade') }}</th>
            <th>{{ __('Value') }}</th>
        </tr>
    </thead>
    <tbody>
        @forelse($data as $record)
            <tr>
                <td>{{ data_get($record, 'exam_grade.exam_enrollment.name', '-') }}</td>
                <td>{{ data_get($record, 'exam_date', '-') }}</td>
                <td>{{ data_get($record, 'exam_grade.exam_enrollment.teacher.name', '-') }}</td>
                <td>{{ data_get($record, 'exam_grade.exam_enrollment.subject.name', '-') }}</td>
                <td>{{ data_get($record, 'student.name', '-') }}</td>
                <td>{{ data_get($record, 'grade_value', '-') }}</td>
                <td>
                    <span class="badge-dynamic" style="background-color: {{ data_get($record, 'grade_color', '#ffffff') }}">
                        {{ data_get($record, 'grade_name', '-') }}
                    </span>
                </td>
            </tr>
        @empty
            <tr>
                <td colspan="7" style="text-align: center;">{{ __('No Grades Found') }}</td>
            </tr>
        @endforelse
    </tbody>
</table>

@include('admin.pages.reports.print.footer')
