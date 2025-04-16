@include('admin.pages.reports.print.header')

@php
    $firstPage = true;
@endphp

@foreach($data->groupBy('group') as $groupName => $groupData)
    @if(!$firstPage)
        <div style="page-break-before: always;"></div>
    @endif
    @php $firstPage = false; @endphp

    <div style="text-align: center; margin-bottom: 20px;">
        <span>{{ __('Study Class') }}: {{ $studyClass }}</span>
        <span>&nbsp;&nbsp;&nbsp;&nbsp;</span>
        <span>{{ __('Group') }}: {{ $groupName }}</span>
        <span>&nbsp;&nbsp;&nbsp;&nbsp;</span>
        <span>{{ __('Month') }}: {{ __($month) }}</span>
    </div>

    <table class="table" style="margin-top: 20px;">
        <thead>
            <tr>
                <th>#</th>
                <th>{{ __('Student Name') }}</th>
                @for($i = 1; $i <= 24; $i++)
                    <th></th>
                @endfor
            </tr>
        </thead>
        <tbody>
            @foreach($groupData as $index => $student)
                <tr>
                    <td>{{ $index + 1 }}</td>
                    <td>{{ $student['name'] }}</td>
                    @for($i = 1; $i <= 24; $i++)
                        <td></td>
                    @endfor
                </tr>
            @endforeach
        </tbody>
    </table>
@endforeach

@include('admin.pages.reports.print.footer')