@include('admin.pages.reports.print.header')

<table>
    <thead>
        <tr>
            <th>{{ __('Date') }}</th>
            <th>{{ __('Expense Type') }}</th>
            <th>{{ __('Note') }}</th>
            <th>{{ __('Value') }}</th>
        </tr>
    </thead>
    <tbody>
        @foreach($data as $expense)
            <tr>
                <td>{{ $expense['finance_date'] }}</td>
                <td>{{ $expense['expenses_type']['name'] }}</td>
                <td>{{ $expense['note'] }}</td>
                <td>{{ $expense['value'] }}</td>
            </tr>
        @endforeach
        <tr class="total-row">
            <td colspan="3" style="text-align: center;"><strong>{{__('Total')}}</strong></td>
            <td><strong>{{ number_format(collect($data)->sum('value'), 2) }}</strong></td>
        </tr>
    </tbody>
</table>

@include('admin.pages.reports.print.footer')
