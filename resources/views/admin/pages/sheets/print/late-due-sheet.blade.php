@include('admin.pages.reports.print.header')

<div class="mt-2 d-flex justify-content-center align-items-center w-100" style="gap: 50px; text-align: center;">
    <span>{{ __('Study Class') }}: {{ $data[0]['study_class'] }}</span>
    <span>&nbsp;&nbsp;&nbsp;&nbsp;</span>
    <span>{{ __('Group') }}: {{ $data[0]['group'] }}</span>
</div>

<table class="table" style="margin-top: 20px;">
    <thead>
        <tr>
            <th>#</th>
            <th>{{ __('Student Name') }}</th>
            <th>{{ __('Late Due Months') }}</th>
            <th>{{ __('Total Late Due') }}</th>
        </tr>
    </thead>
    <tbody>
        @foreach($data[0]['studentsWithLateDues'] as $index => $student)
            <tr>
                <td>{{ $index + 1 }}</td>
                <td>{{ $student['name'] }}</td>
                <td>
                    <ul>
                        @foreach($student['late_due_months'] as $month => $amount)
                            <li>{{ __($month) }}</li>
                        @endforeach
                    </ul>
                </td>
                <td>{{ $student['total_late_due'] }}</td>
            </tr>
        @endforeach
    </tbody>
</table>

@include('admin.pages.reports.print.footer')
