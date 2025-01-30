@include('admin.pages.reports.print.header')

<table>
    <thead>
        <tr>
            <th>{{ __('Session Date Time') }}</th>
            <th>{{ __('Teacher') }}</th>
            <th>{{ __('Subject') }}</th>
            <th>{{ __('Name') }}</th>
            <th>{{ __('Status') }}</th>
        </tr>
    </thead>
    <tbody>
        @forelse($data as $record)
            <tr>
                <td>
                    {{ \Carbon\Carbon::parse($record['session']['session_date'])->format('Y-m-d') }}
                </td>
                <td>{{ $record['session']['teacher']['name'] }}</td>
                <td>{{ $record['session']['subject']['name'] }}</td>
                <td>{{ $record['student']['name'] }}</td>
                <td>
                    @if ($record['active'] == 1)
                        <span class="text-success">&#10004;</span>
                    @else
                        <span class="text-danger">&#10006;</span>
                    @endif
                </td>
            </tr>
        @empty
            <tr>
                <td colspan="5" class="text-center">{{ __('No Attendance Records Found') }}</td>
            </tr>
        @endforelse
    </tbody>
</table>

@include('admin.pages.reports.print.footer')
