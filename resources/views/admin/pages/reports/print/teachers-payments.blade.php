@include('admin.pages.reports.print.header')

<table>
    <thead>
        <tr>
            <th>{{ __('Payment Date') }}</th>
            <th>{{ __('Billing Month') }}</th>
            <th>{{ __('Teacher Name') }}</th>
            <th>{{ __('Payment Type') }}</th>
            <th>{{__('Group')}} / {{__('Subject')}}</th>
            <th>{{ __('Status') }}</th>
            <th>{{ __('Amount') }}</th>
            <th>{{ __('Discounted') }}</th>
            <th>{{ __('Bonus') }}</th>
            <th>{{ __('Paid') }}</th>
            <th>{{ __('Total') }}</th>
        </tr>
    </thead>
    <tbody>
        @foreach($data as $record)
            <tr>
                <td>{{ \Carbon\Carbon::parse($record['payment_date'])->format('Y-m-d') }}</td>
                <td>{{ $record['transaction']['billing_month'] }}</td>
                <td>{{ $record['teacher']['name'] }}</td>
                <td>{{ __($record['payment_type']) }}</td>
                <td>{{ $record['group']['name']??'' }} / {{ $record['subject']['name']??'' }}</td>
                <td><span class="badge" style="background-color: {{ $record['payment_status']['color'] }}">{{ $record['payment_status']['name'] }}</span></td>
                <td>{{ number_format($record['amount'], 2) }}</td>
                <td>{{ number_format($record['discounted'], 2) }}</td>
                <td>{{ number_format($record['bonus'], 2) }}</td>
                <td>{{ number_format($record['paid'], 2) }}</td>
                <td>{{ number_format($record['total'], 2) }}</td>
            </tr>
        @endforeach
        <tr>
            <td colspan="6">{{__('Total')}}</td>
            <td>{{number_format(collect($data)->sum('amount'), 2)}}</td>
            <td>{{number_format(collect($data)->sum('discounted'), 2)}}</td>
            <td>{{number_format(collect($data)->sum('bonus'), 2)}}</td>
            <td>{{number_format(collect($data)->sum('paid'), 2)}}</td>
            <td>{{number_format(collect($data)->sum('total'), 2)}}</td>
        </tr>
    </tbody>
</table>

@include('admin.pages.reports.print.footer')
