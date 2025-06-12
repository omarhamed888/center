@include('admin.pages.reports.print.header')

<table>
    <thead>
        <tr>
            <th>{{ __('Student Name') }}</th>
            <th>{{ __('Group') }}</th>
            <th>{{ __('Total') }}</th>
            <th>{{ __('Value') }}</th>
        </tr>
    </thead>
    <tbody>
        @forelse($data as $record)
            <tr>
                <td>{{ $record['student']['name'] }}</td>
                <td>{{ $record['group_name'] }}</td>
                <td>{{ $record['total_grade'] }}</td>
                <td>
                    @if ($record['total_grade'] == 0)
                        <span class="badge-dynamic" style="background-color: #ffffff;">
                            {{ __('the student did not attend the exam') }}
                        </span>
                    @else
                        <span class="badge-dynamic" style="background-color: {{ $record['grade_color'] }};">
                            {{ $record['grade_name'] }}
                        </span>
                    @endif
                </td>
            </tr>
        @empty
            <tr>
                <td colspan="4" class="text-center">{{ __('No records found') }}</td>
            </tr>
        @endforelse
    </tbody>
</table>

@include('admin.pages.reports.print.footer')