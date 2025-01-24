@include('admin.pages.reports.print.header')

<table>
    <thead>
        <tr>
            <th>{{ __('Payment Date') }}</th>
            <th>{{ __('Student Name') }}</th>
            <th>{{ __('Status') }}</th>
            <th>{{ __('Amount') }}</th>
            <th>{{ __('Discounted') }}</th>
            <th>{{ __('Paid') }}</th>
            <th>{{ __('Remain') }}</th>
        </tr>
    </thead>
    <tbody>
        @foreach($data as $record)
            <tr>
                <td>{{ \Carbon\Carbon::parse($record['payment_date'])->format('Y-m-d') }}</td>
                <td>{{ $record['student']['name'] }}</td>
                <td><span class="badge" style="background-color: {{ $record['payment_status']['color'] }}">{{ $record['payment_status']['name'] }}</span></td>
                <td>{{ number_format($record['amount'], 2) }}</td>
                <td>{{ number_format($record['discounted'], 2) }}</td>
                <td>{{ number_format($record['paid'], 2) }}</td>
                <td>{{ number_format($record['remain'], 2) }}</td>
            </tr>
        @endforeach
        <tr>
            <td colspan="3">{{__('Total')}}</td>
            <td>{{number_format(collect($data)->sum('amount'), 2)}}</td>
            <td>{{number_format(collect($data)->sum('discounted'), 2)}}</td>
            <td>{{number_format(collect($data)->sum('paid'), 2)}}</td>
            <td>{{number_format(collect($data)->sum('remain'), 2)}}</td>
        </tr>
    </tbody>
</table>

@include('admin.pages.reports.print.footer')
