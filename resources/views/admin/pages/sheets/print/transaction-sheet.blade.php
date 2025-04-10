@include('admin.pages.reports.print.header')

@foreach($data->groupBy('group') as $groupName => $groupData)
    <div class="mt-2 d-flex justify-content-center align-items-center w-100" style="gap: 50px; text-align: center;">
        <span>{{ __('Study Class') }}: {{ $groupData->first()['study_class'] }}</span>
        <span>&nbsp;&nbsp;&nbsp;&nbsp;</span>
        <span>{{ __('Group') }}: {{ $groupName }}</span>
    </div>

    <table class="table" style="margin-top: 20px;">
        <thead>
            <tr>
                <th>#</th>
                <th>{{ __('Student Name') }}</th>
                @foreach($groupData->first()['months'] as $month)
                    <th>{{ trans(\Carbon\Carbon::createFromFormat('m', $month)->format('F')) }}</th>
                @endforeach
            </tr>
        </thead>
        <tbody>
            @foreach($groupData as $index => $student)
                <tr>
                    <td>{{ $index + 1 }}</td>
                    <td>{{ $student['name'] }}</td>
                    @foreach($student['months'] as $month)
                        <td></td>
                    @endforeach
                </tr>
            @endforeach
        </tbody>
    </table>

    @if(!$loop->last)
        <div style="page-break-after: always;"></div>
    @endif
@endforeach

@include('admin.pages.reports.print.footer')