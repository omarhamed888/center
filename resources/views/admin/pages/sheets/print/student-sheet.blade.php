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
            <th>{{ __('Phone') }}</th>
            <th>{{ __('Notes') }}</th>
        </tr>
    </thead>
    <tbody>
        @foreach($data as $index => $student)
            <tr>
                <td>{{ $index + 1 }}</td>
                <td>{{ $student['name'] }}</td>
                <td>{{ $student['phone'] }}</td>
                <td></td>
            </tr>
        @endforeach
    </tbody>
</table>

@include('admin.pages.reports.print.footer')
