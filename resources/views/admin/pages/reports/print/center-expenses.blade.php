<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
    <meta charset="UTF-8">
    <title>{{ $title }}</title>
    <style>
        body {
            font-family: 'dejavusans', sans-serif;
            direction: rtl;
        }
        table {
            width: 100%;
            border-collapse: collapse;
        }
        th, td {
            border: 1px solid #000;
            padding: 8px;
            text-align: right;
        }
    </style>
</head>
<body>
    <h1>{{ $title }}</h1>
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
                    <td>{{ $expense->finance_date }}</td>
                    <td>{{ $expense->expenses_type->name }}</td>
                    <td>{{ $expense->note }}</td>
                    <td>{{ $expense->value }}</td>
                </tr>
            @endforeach
            <tr>
                <td colspan="3">{{__('Total')}}</td>
                <td>{{$data->sum('value')}}</td>
            </tr>
        </tbody>
    </table>
</body>
</html>
