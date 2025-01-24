@include('admin.pages.reports.print.header')

<table>
    <thead>
        <tr>
            <th rowspan="2">{{ __('Date & Time') }}</th>
            <th rowspan="2">{{ __('Type') }}</th>
            <th rowspan="2">{{ __('User Name') }}</th>
            <th rowspan="2">{{ __('Event') }}</th>
            <th rowspan="2">{{ __('Name') }}</th>
            <th class="text-center" colspan="3">{{ __("Changes") }}</th>
        </tr>
        <tr>
            <th>{{ __('Field') }}</th>
            <th>{{ __('Old Value') }}</th>
            <th>{{ __('New Value') }}</th>
        </tr>
    </thead>
    <tbody>
        @foreach($data as $audit)
            @php
                $changes = $audit['old_values'] ?? []; 
                $newChanges = $audit['new_values'] ?? []; 
                $rowspan = $audit['event']!='deleted'?max(1, count($newChanges)):max(1, count($changes));

                $types = [
                    'App\Models\StudentTransactionDetail' => 'Student Transactions',
                    'App\Models\TeacherTransactionDetail' => 'Teacher Transactions',
                    'App\Models\Finance' => 'Finances'
                ];
            @endphp
            <tr>
                <td rowspan="{{ $rowspan }}">{{ date('Y-m-d H:i:s', strtotime($audit['created_at'])) }}</td>
                <td rowspan="{{ $rowspan }}">{{ __($types[$audit['auditable_type']]) }}</td>
                <td rowspan="{{ $rowspan }}">{{ $audit['admin_name'] }}</td>
                <td rowspan="{{ $rowspan }}">{{ __($audit['event']) }}</td>
                <td rowspan="{{ $rowspan }}">{{$audit['custom_name']}}</td>
                @foreach($audit['event']!='deleted'?$newChanges:$changes as $field => $newValue)
                    @if (!$loop->first)
                        <tr>
                    @endif
                    <td>{{ __($field) }}</td>
                    <td>{{ !in_array($field, $audit['replacable_fields'])?($changes[$field] ?? '-'):$audit['old_status'] }}</td>
                    @if ($audit['event']!='deleted')
                        <td>{{ !in_array($field, $audit['replacable_fields'])?(is_array($newValue) ? json_encode($newValue) : $newValue):$audit['new_status'] }}</td>
                    @else
                        <td></td>
                    @endif
                    </tr>
                @endforeach
            </tr>
        @endforeach
    </tbody>
</table>

@include('admin.pages.reports.print.footer')
