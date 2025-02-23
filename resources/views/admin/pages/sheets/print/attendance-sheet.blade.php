@include('admin.pages.reports.print.header')

<div class="mt-2 d-flex justify-content-center align-items-center w-100" style="gap: 50px; text-align: center;">
    <span>{{ __('Study Class') }}: {{ $data[0]['study_class'] }}</span>
    <span>&nbsp;&nbsp;&nbsp;&nbsp;</span>
    <span>{{ __('Group') }}: {{ $data[0]['group'] }}</span>
    <span>&nbsp;&nbsp;&nbsp;&nbsp;</span>
    <span>{{ __('Month') }}: {{ __($data[0]['month']) }}</span>
</div>

<table class="table" style="margin-top: 20px;">
    <thead>
        <tr>
            <th>{{ __('Student Name') }}</th>
            @for($i = 1; $i <= 24; $i++)
                <th></th>
            @endfor
        </tr>
    </thead>
    <tbody>
        @foreach($data as $student)
            <tr>
                <td>{{ $student['name'] }}</td>
                @for($i = 1; $i <= 24; $i++)
                    <td></td>
                @endfor
            </tr>
        @endforeach
    </tbody>
</table>

@include('admin.pages.reports.print.footer')
