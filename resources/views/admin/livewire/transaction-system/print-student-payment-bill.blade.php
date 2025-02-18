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
            @foreach ($data['transactions'] as $transaction)
                @php
                    $totalAmount += $transaction->amount;
                    $totalPaid += $transaction->paid;
                @endphp
                <tr>
                    <td>{{ $transaction->billing_month }}</td>
                    <td>{{ $transaction->payment_date }}</td>
                    <td>{{ $transaction->amount }}</td>
                    <td>{{ $transaction->paid }}</td>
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
