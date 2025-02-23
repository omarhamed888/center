@include('admin.pages.reports.print.header')

<div class="mt-2 d-flex justify-content-center align-items-center w-100" style="gap: 50px; text-align: center;">
    <span>{{ __('Study Class') }}: {{ $data[0]['study_class'] }}</span>
    <span>&nbsp;&nbsp;&nbsp;&nbsp;</span>
    <span>{{ __('Group') }}: {{ $data[0]['group'] }}</span>
</div>

<table class="table" style="margin-top: 20px;">
    <thead>
        <tr>
            <th>{{ __('Student Name') }}</th>
            @foreach($data[0]['months'] as $month)
                <th>{{ trans(\Carbon\Carbon::createFromFormat('m', $month)->format('F')) }}</th>
            @endforeach
        </tr>
    </thead>
    <tbody>
        @foreach($data as $student)
            <tr>
                <td>{{ $student['name'] }}</td>
                @foreach($student['months'] as $month)
                    <td></td>
                @endforeach
            </tr>
        @endforeach
    </tbody>
</table>

@include('admin.pages.reports.print.footer')
