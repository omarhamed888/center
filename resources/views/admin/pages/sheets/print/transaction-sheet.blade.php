@include('admin.pages.reports.print.header')

<table>
    <thead>
        <tr>
            <th>{{ __('Student Name') }}</th>
            @foreach($data[0]['months'] as $month)
                <th>{{ trans(\Carbon\Carbon::createFromFormat('m', $month)->format('F')) }}</th>
            @endforeach
        </tr>
    </thead>
    <tbody>
        @foreach($data as $student)
            <tr>
                <td>{{ $student['name'] }}</td>
                @foreach($student['months'] as $month)
                    <td></td>
                @endforeach
            </tr>
        @endforeach
    </tbody>
</table>

@include('admin.pages.reports.print.footer')