@include('admin.pages.reports.print.header')

<table>
    <thead>
        <tr>
            <th>{{ __('Session Date Time') }}</th>
            <th>{{ __('Teacher') }}</th>
            <th>{{ __('Subject') }}</th>
            <th>{{ __('Name') }}</th>
            <th>{{ __('Homework Status') }}</th>
            <th>{{ __('Student Behavior') }}</th>
        </tr>
    </thead>
    <tbody>
        @forelse($data as $record)
            <tr>
                <td>
                    {{ \Carbon\Carbon::parse($record['group_session']['session_date'])->format('Y-m-d') }}
                </td>
                <td>{{ $record['group_session']['teacher']['name'] }}</td>
                <td>{{ $record['group_session']['subject']['name'] }}</td>
                <td>{{ $record['student']['name'] }}</td>
                <td>
                    <span class="badge-dynamic" style="background-color: {{ $record['homework_status']['color'] }}">
                        {{ $record['homework_status']['name'] }}
                    </span>
                </td>
                <td>
                    <span class="badge-dynamic" style="background-color: {{ $record['student_behavior']['color'] }}">
                        {{ $record['student_behavior']['name'] }}
                    </span>
                </td>
            </tr>
        @empty
            <tr>
                <td colspan="6" class="text-center">{{ __('No Daily Follow-Up Found') }}</td>
            </tr>
        @endforelse
    </tbody>
</table>

@include('admin.pages.reports.print.footer')
