@include('admin.pages.reports.print.header')

@foreach($data->groupBy('group') as $groupName => $groupData)
    <!-- This header will appear in the HTML view -->
    <div class="visible-header" style="text-align: center; margin: 15px 0;">
        <span style="margin-right: 50px;">{{ __('Study Class') }}: {{ $groupData[0]['study_class'] }}</span>
        <span style="margin-right: 50px;">{{ __('Group') }}: {{ $groupName }}</span>
        <span>{{ __('Month') }}: {{ __($groupData[0]['month']) }}</span>
    </div>

    <table class="attendance-table" style="width: 100%; border-collapse: collapse;">
        <!-- This header will repeat on each printed page -->
        <thead>
            <tr>
                <th colspan="26" style="text-align: center; border-bottom: 2px solid #000; padding: 10px 0;">
                    <span style="margin-right: 50px;">{{ __('Study Class') }}: {{ $groupData[0]['study_class'] }}</span>
                    <span style="margin-right: 50px;">{{ __('Group') }}: {{ $groupName }}</span>
                    <span>{{ __('Month') }}: {{ __($groupData[0]['month']) }}</span>
                </th>
            </tr>
            <tr>
                <th style="width: 5%;">#</th>
                <th style="width: 30%;">{{ __('Student Name') }}</th>
                @for($i = 1; $i <= 24; $i++)
                    <th style="width: 2.7%;"></th>
                @endfor
            </tr>
        </thead>
        <tbody>
            @foreach($groupData as $index => $student)
                <tr style="page-break-inside: avoid;">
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

@push('styles')
    <style>
        @media print {
            .visible-header {
                display: none;
            }
            .attendance-table {
                page-break-inside: auto;
            }
            .attendance-table thead {
                display: table-header-group;
            }
            .attendance-table tbody tr {
                page-break-inside: avoid;
            }
            body {
                margin: 0;
                padding: 0;
            }
        }
    </style>
@endpush