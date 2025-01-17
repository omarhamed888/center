@include('admin.pages.reports.print.header')

<table>
    <thead>
        <tr>
            <th>#</th>
            <th>{{ __('Date') }}</th>
            <th>{{ __('Expense Type') }}</th>
            <th>{{ __('Note') }}</th>
            <th>{{ __('Value') }}</th>
        </tr>
    </thead>
    <tbody>
        @foreach($data as $index => $expense)
            <tr>
                <td>{{ $index + 1 }}</td>
                <td>{{ $expense->finance_date }}</td>
                <td>{{ $expense->expenses_type->name }}</td>
                <td>{{ $expense->note }}</td>
                <td>{{ $expense->value }}</td>
            </tr>
        @endforeach
        <tr class="total-row">
            <td colspan="4" style="text-align: center;"><strong>{{__('Total')}}</strong></td>
            <td><strong>{{number_format($data->sum('value'), 2)}}</strong></td>
        </tr>
    </tbody>
</table>

@include('admin.pages.reports.print.footer')
