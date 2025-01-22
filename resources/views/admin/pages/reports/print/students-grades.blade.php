@include('admin.pages.reports.print.header')

<table>
    <thead>
        <tr>
            <th>{{ __('Exam Name') }}</th>
            <th>{{ __('Date') }}</th>
            <th>{{ __('Name') }}</th>
            <th>{{ __('Grade') }}</th>
            <th>{{ __('Value') }}</th>
        </tr>
    </thead>
    <tbody>
        @foreach($data as $record)
            <tr>
                <td>{{ $record['exam_grade']['exam_enrollment']['name'] }}</td>
                <td>
                    {{ $record['exam_date'] }}
                </td>
                <td>{{ $record['student']['name'] }}</td>
                <td>
                    {{ $record['exam_grade']['grade'] }}
                </td>
                <td>
                    <span class="badge-dynamic" style="background-color: {{ $record['grade_color'] }}">
                        {{ $record['grade_name'] }}
                    </span>
                </td>
            </tr>
        @endforeach
    </tbody>
</table>

@include('admin.pages.reports.print.footer')
