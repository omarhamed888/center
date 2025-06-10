@include('admin.pages.reports.print.header')

<table style="width: 100%; border-collapse: collapse; margin-top: 20px;">
    <thead>
        <tr>
            <th>{{ __('Name') }}</th>
            <th>{{ __('Group') }}</th>
            <th>{{ __('Billing Month') }}</th>
            <th>{{ __('Payment Date') }}</th>
            <th>{{ __('Status') }}</th>
            <th>{{ __('Amount') }}</th>
            <th>{{ __('Discounted') }}</th>
            <th>{{ __('Paid') }}</th>
            <th>{{ __('Remain') }}</th>
        </tr>
    </thead>
    <tbody>
        @foreach($studentsData as $studentData)
            @foreach($studentData['payments'] as $payment)
                <tr>
                    @if($loop->first)
                        <td rowspan="{{ count($studentData['payments']) }}">{{ $studentData['student']['name'] }}</td>
                        <td rowspan="{{ count($studentData['payments']) }}">{{ $groupName }}</td>
                    @endif
                    <td>{{ __($payment['billing_month_name']) }}</td>
                    <td>{{ \Carbon\Carbon::parse($payment['payment_date'])->format('Y-m-d') }}</td>
                    <td><span class="badge" style="background-color: {{ $payment['payment_status']['color'] }}">{{ $payment['payment_status']['name'] }}</span></td>
                    <td>{{ number_format($payment['amount'], 2) }}</td>
                    <td>{{ number_format($payment['discounted'], 2) }}</td>
                    <td>{{ number_format($payment['paid'], 2) }}</td>
                    <td>{{ number_format($payment['remain'], 2) }}</td>
                </tr>
            @endforeach
        @endforeach
        
        <tr style="background-color: #e0e0e0;">
            <td colspan="5" style="text-align: center;"><strong>{{ __('Total') }}</strong></td>
            <td><strong>{{ number_format($groupTotals['amount'], 2) }}</strong></td>
            <td><strong>{{ number_format($groupTotals['discounted'], 2) }}</strong></td>
            <td><strong>{{ number_format($groupTotals['paid'], 2) }}</strong></td>
            <td><strong>{{ number_format($groupTotals['remain'], 2) }}</strong></td>
        </tr>
    </tbody>
</table>

@include('admin.pages.reports.print.footer')