@include('admin.pages.reports.print.header')

<table>
    <thead>
        <tr>
            <th>{{ __('Group') }}</th>
            <th>{{ __('Classroom') }}</th>
            <th>{{ __('Subject') }}</th>
            <th>{{ __('Day') }}</th>
            <th>{{ __('From') }}</th>
            <th>{{ __('To') }}</th>
        </tr>
    </thead>
    <tbody>
        @forelse($data as $schedule)
            <tr>
                <td>{{ $schedule['group']['name'] ?? '-' }}</td>
                <td>{{ $schedule['group']['classroom']['name'] ?? '-' }}</td>
                <td>{{ $schedule['subject']['name'] ?? '-' }}</td>
                <td>{{ __(WEEK_DAYES[$schedule['day_of_week']]) }}</td>
                <td>{{ $schedule['start_time'] }}</td>
                <td>{{ $schedule['end_time'] }}</td>
            </tr>
        @empty
            <tr>
                <td colspan="6" class="text-center">{{ __('No schedules found') }}</td>
            </tr>
        @endforelse
    </tbody>
</table>

@include('admin.pages.reports.print.footer')