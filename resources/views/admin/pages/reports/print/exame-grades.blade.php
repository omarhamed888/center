@include('admin.pages.reports.print.header')

<table>
    <thead>
        <tr>
            <th>{{ __('Student Name') }}</th>
            <th>{{ __('Total') }}</th>
            <th>{{ __('Value') }}</th>
        </tr>
    </thead>
    <tbody>
        @forelse($data as $record)
            <tr>
                <td>{{ $record['student']['name'] }}</td>
                <td>{{ $record['total_grade'] }}</td>
                <td>
                    <span class="badge-dynamic" style="background-color: {{ $record['grade_color'] }};">
                        {{ $record['grade_name'] }}
                    </span>
                </td>
            </tr>
        @empty
            <tr>
                <td colspan="3" class="text-center">{{ __('No records found') }}</td>
            </tr>
        @endforelse
    </tbody>
</table>

@include('admin.pages.reports.print.footer')