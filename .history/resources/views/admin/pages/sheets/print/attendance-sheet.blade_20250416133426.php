@include('admin.pages.reports.print.header')

@foreach($data->groupBy('group') as $groupName => $groupData)
    <div class="mt-2 d-flex justify-content-center align-items-center w-100" style="gap: 50px; text-align: center;">
        <span>{{ __('Study Class') }}: {{ $groupData[0]['study_class'] }}</span>
        <span>&nbsp;&nbsp;&nbsp;&nbsp;</span>
        <span>{{ __('Group') }}: {{ $groupName }}</span>
        <span>&nbsp;&nbsp;&nbsp;&nbsp;</span>
        <span>{{ __('Month') }}: {{ __($groupData[0]['month']) }}</span>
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

    @if(!$loop->last)
    @if(!$loop->last)
        <div style="page-break-after: always;"></div>
        <!-- Repeat header for next page -->
        <div style="position: fixed; top: 0; left: 0; right: 0; text-align: center; margin-bottom: 20px; background: white; padding: 10px 0;">
            <span>{{ __('Study Class') }}: {{ $studyClass }}</span>
            <span>&nbsp;&nbsp;&nbsp;&nbsp;</span>
            <span>{{ __('Group') }}: {{ $groupName }}</span>
            <span>&nbsp;&nbsp;&nbsp;&nbsp;</span>
            <span>{{ __('Month') }}: {{ __($month) }}</span>
        </div>
    @endif 
    @endif
@endforeach

@include('admin.pages.reports.print.footer')