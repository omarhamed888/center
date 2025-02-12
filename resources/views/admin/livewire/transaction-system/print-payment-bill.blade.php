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
        @foreach ($data['results'] as $result)
            @php
                $amount = $data['payment_student'][$result['month']] ?? 0;
                $paid = $data['paid'][$result['month']] ?? 0;
                $totalAmount += $amount;
                $totalPaid += $paid;
            @endphp
            <tr>
                <td>{{ $result['month_name'] }}</td>
                <td>{{ date('Y-m-d') }}</td>
                <td>{{ $amount }}</td>
                <td>{{ $paid }}</td>
            </tr>
        @endforeach
    </tbody>
    <tfoot>
        <tr>
            <th colspan="2">{{ __('Total') }}</th>
            <th>{{ $totalAmount }}</th>
            <th>{{ $totalPaid }}</th>
        </tr>
    </tfoot>
</table>

@include('admin.pages.reports.print.footer')
