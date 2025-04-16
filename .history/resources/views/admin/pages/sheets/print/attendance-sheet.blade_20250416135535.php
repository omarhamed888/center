@push('styles')
    <style>
        @media print {
            thead {
                display: table-header-group;
            }
            tr {
                page-break-inside: avoid;
            }
        }
    </style>
@endpush

@include('admin.pages.reports.print.header')

@foreach($data->groupBy('group') as $groupName => $groupData)
    <table class="table" style="margin-top: 20px;">
        <thead>
            <tr>
                <th colspan="{{ 26 }}" style="text-align: center; border-bottom: none;">
                    <div style="display: flex; justify-content: center; gap: 50px; margin-bottom: 10px;">
                        <span>{{ __('Study Class') }}: {{ $groupData[0]['study_class'] }}</span>
                        <span>{{ __('Group') }}: {{ $groupName }}</span>
                        <span>{{ __('Month') }}: {{ __($groupData[0]['month']) }}</span>
                    </div>
                </th>
            </tr>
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
        <div style="page-break-after: always;"></div> 
    @endif
@endforeach

@include('admin.pages.reports.print.footer')