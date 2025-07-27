@include('admin.pages.reports.print.header')

<div style="text-align: center; margin-bottom: 20px;">
    <h2>{{ __('Group Transaction Bill') }}</h2>
    <p><strong>{{ __('Group Name') }}:</strong> {{ $groupName }}</p>
    <p><strong>{{ __('Billing Month') }}:</strong> {{ $billingMonth }}</p>
    <p><strong>{{ __('Academic Year') }}:</strong> {{ $academicYear }}</p>
</div>

@foreach ($studentsData as $index => $studentData)
    <div style="margin-bottom: 30px; page-break-inside: avoid;">
        <h3 style="color: #007bff; border-bottom: 2px solid #007bff; padding-bottom: 5px;">
            {{ __('Student') }} {{ $index + 1 }}: {{ $studentData['studentName'] }}
        </h3>
        
        <table style="width: 100%; border-collapse: collapse; margin-top: 10px;">
            <thead>
                <tr style="background-color: #f8f9fa;">
                    <th style="border: 1px solid #dee2e6; padding: 8px; text-align: left;">{{ __('Billing Month') }}</th>
                    <th style="border: 1px solid #dee2e6; padding: 8px; text-align: left;">{{ __('Payment Date') }}</th>
                    <th style="border: 1px solid #dee2e6; padding: 8px; text-align: right;">{{ __('Amount') }}</th>
                    <th style="border: 1px solid #dee2e6; padding: 8px; text-align: right;">{{ __('Paid') }}</th>
                    <th style="border: 1px solid #dee2e6; padding: 8px; text-align: right;">{{ __('Remain') }}</th>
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
                        $totalRemain += $transaction->remain;
                    @endphp
                    <tr>
                        <td style="border: 1px solid #dee2e6; padding: 8px;">{{ $transaction->billing_month }}</td>
                        <td style="border: 1px solid #dee2e6; padding: 8px;">{{ $transaction->payment_date ? $transaction->payment_date->format('Y-m-d') : '-' }}</td>
                        <td style="border: 1px solid #dee2e6; padding: 8px; text-align: right;">{{ number_format($transaction->amount, 2) }}</td>
                        <td style="border: 1px solid #dee2e6; padding: 8px; text-align: right;">{{ number_format($transaction->paid, 2) }}</td>
                        <td style="border: 1px solid #dee2e6; padding: 8px; text-align: right;">{{ number_format($transaction->remain, 2) }}</td>
                    </tr>
                @endforeach
            </tbody>
            <tfoot>
                <tr style="background-color: #e9ecef; font-weight: bold;">
                    <th colspan="2" style="border: 1px solid #dee2e6; padding: 8px; text-align: left;">{{ __('Total') }}</th>
                    <th style="border: 1px solid #dee2e6; padding: 8px; text-align: right;">{{ number_format($totalAmount, 2) }}</th>
                    <th style="border: 1px solid #dee2e6; padding: 8px; text-align: right;">{{ number_format($totalPaid, 2) }}</th>
                    <th style="border: 1px solid #dee2e6; padding: 8px; text-align: right;">{{ number_format($totalRemain, 2) }}</th>
                </tr>
            </tfoot>
        </table>
    </div>
    
    @if ($index < count($studentsData) - 1)
        <div style="page-break-after: always;"></div>
    @endif
@endforeach

@include('admin.pages.reports.print.footer') 