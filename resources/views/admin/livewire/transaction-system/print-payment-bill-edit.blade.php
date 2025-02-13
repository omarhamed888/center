@include('admin.pages.reports.print.header')

<p>{{ __('Student Name') }}: {{ $data['studentName'] }}</p>
<p>{{ __('Group Name') }}: {{ $data['groupName'] }}</p>

<table>
    <thead>
        <tr>
            <th>{{ __('Billing Month') }}</th>
            <th>{{ __('Payment Date') }}</th>
            <th>{{ __('Amount') }}</th>
            <th>{{ __('Paid') }}</th>
        </tr>
    </thead>
    <tbody>
        @php
            $totalAmount = 0;
            $totalPaid = 0;
        @endphp
        @foreach ($data['studentPays'] as $payment)
            @php
                $totalAmount += $payment->amount;
                $totalPaid += $data['paid'][$payment->id];
            @endphp
            <tr>
                <td>{{ $data['billingMonth'][$payment->id] }}</td>
                <td>{{ $data['payment_date'][$payment->id]->format('Y-m-d') }}</td>
                <td>{{ number_format($payment->amount, 2) }}</td>
                <td>{{ number_format($data['paid'][$payment->id], 2) }}</td>
            </tr>
        @endforeach
        <tr>
            <td colspan="2"><strong>{{ __('Total') }}</strong></td>
            <td><strong>{{ number_format($totalAmount, 2) }}</strong></td>
            <td><strong>{{ number_format($totalPaid, 2) }}</strong></td>
        </tr>
    </tbody>
</table>

@include('admin.pages.reports.print.footer')
