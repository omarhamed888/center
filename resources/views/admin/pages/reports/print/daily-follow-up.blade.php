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
            <th>{{ __('Daily Study') }}</th>
        </tr>
    </thead>
    <tbody>
        @forelse($records as $record)
            <tr>
                <td>
                    {{ \Carbon\Carbon::parse($record['group_session']['session_date'])->format('Y-m-d') }}
                </td>
                <td>{{ $record['group_session']['teacher'] }}</td>
                <td>{{ $record['group_session']['subject'] }}</td>
                <td>{{ $student->name }}</td>
                <td>
                    <span class="badge-dynamic" style="background-color: {{ $record['homework_status']['color'] ?? '#ffffff' }}; font-weight: bold;">
                        {{ $record['homework_status']['name'] ?? '-' }}
                    </span>
                </td>
                <td>
                    <span class="badge-dynamic" style="background-color: {{ $record['student_behavior']['color'] ?? '#ffffff' }}; font-weight: bold;">
                        {{ $record['student_behavior']['name'] ?? '-' }}
                    </span>
                </td>
                <td>
                    <span class="badge-dynamic" style="background-color: {{ $record['daily_study']['color'] ?? '#ffffff' }}; font-weight: bold;">
                        {{ $record['daily_study']['name'] ?? '-' }}
                    </span>
                </td>
            </tr>
        @empty
            <tr>
                <td colspan="7" class="text-center">{{ __('No Daily Follow-Up Found') }}</td>
            </tr>
        @endforelse
    </tbody>
</table>

@include('admin.pages.reports.print.footer')