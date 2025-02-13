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
        <tr>
            <td>{{ $data['billingMonth'] }}</td>
            <td>{{ $data['paymentDate'] }}</td>
            <td>{{ number_format($data['amount'], 2) }}</td>
            <td>{{ number_format($data['paid'], 2) }}</td>
        </tr>
        <tr>
            <td colspan="2">{{ __('Total') }}</td>
            <td>{{ number_format($data['amount'], 2) }}</td>
            <td>{{ number_format($data['paid'], 2) }}</td>
        </tr>
    </tbody>
</table>

@include('admin.pages.reports.print.footer')
