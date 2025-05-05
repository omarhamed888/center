@include('admin.pages.reports.print.header')

<table style="width: 100%; border-collapse: collapse; margin-top: 20px;">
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
        @foreach($payments ?? $data as $payment)
            <tr>
                <td>{{ \Carbon\Carbon::parse($payment['payment_date'])->format('Y-m-d') }}</td>
                <td>{{ $student->name }}</td>
                <td><span class="badge" style="background-color: {{ $payment['payment_status']['color'] }}">{{ $payment['payment_status']['name'] ?? '-' }}</span></td>
                <td>{{ number_format($payment['amount'], 2) }}</td>
                <td>{{ number_format($payment['discounted'], 2) }}</td>
                <td>{{ number_format($payment['paid'], 2) }}</td>
                <td>{{ number_format($payment['remain'], 2) }}</td>
            </tr>
        @endforeach

        <tr>
            <td colspan="3">{{__('Total')}}</td>
            <td>{{number_format(collect($payments ?? $data)->sum('amount'), 2)}}</td>
            <td>{{number_format(collect($payments ?? $data)->sum('discounted'), 2)}}</td>
            <td>{{number_format(collect($payments ?? $data)->sum('paid'), 2)}}</td>
            <td>{{number_format(collect($payments ?? $data)->sum('remain'), 2)}}</td>
        </tr>
    </tbody>
</table>

@include('admin.pages.reports.print.footer')