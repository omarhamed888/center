@include('admin.pages.reports.print.header')

<style>
    .student-section {
        margin-bottom: 80px;
        page-break-inside: avoid;
    }
    
    .student-header {
        padding: 8px;
        margin-bottom: 10px;
    }
    
    .compact-table {
        font-size: 10px;
    }
    
    .page-break {
        page-break-before: always;
    }
    
    .no-page-break {
        page-break-inside: avoid;
    }
</style>

@foreach ($studentsData as $index => $studentData)
    @if ($index > 0 && $index % 4 == 0)
        <div class="page-break"></div>
    @endif
    
    <div class="student-section no-page-break">
        <div class="student-header">
            <div class="student-name">{{ __('Student Name') }} : {{ $studentData['studentName'] }}</div>
            <div class="student-name">{{ __('Group Name') }} : {{ $studentData['groupName'] }}</div>
        </div>
        
        <table class="compact-table">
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
                    $totalRemain = 0;
                @endphp
                @foreach ($studentData['transactions'] as $transaction)
                    @php
                        $totalAmount += $transaction->amount;
                        $totalPaid += $transaction->paid;
                        $totalRemain += ($transaction->amount - $transaction->paid);
                    @endphp
                    <tr>
                        <td>{{ __($transaction->billing_month) }}</td>
                        <td>{{ $transaction->payment_date }}</td>
                        <td>{{ $transaction->amount }}</td>
                        <td>{{ $transaction->paid }}</td>
                    </tr>
                @endforeach
            </tbody>
            <tfoot>
                <tr class="total-row">
                    <th colspan="2">{{ __('Total') }}</th>
                    <th>{{ $totalAmount }}</th>
                    <th>{{ $totalPaid }}</th>
                </tr>
            </tfoot>
        </table>
    </div>
@endforeach

@include('admin.pages.reports.print.footer') 