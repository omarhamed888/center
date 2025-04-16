@include('admin.pages.reports.print.header')

@foreach($data->groupBy('group') as $groupName => $groupData)
    <div class="print-section">
        <!-- This header will appear on every printed page -->
        <div class="print-header" style="position: fixed; top: 0; left: 0; right: 0; text-align: center; padding: 10px; background: white; display: none;">
            <span style="margin-right: 50px;">{{ __('Study Class') }}: {{ $groupData[0]['study_class'] }}</span>
            <span style="margin-right: 50px;">{{ __('Group') }}: {{ $groupName }}</span>
            <span>{{ __('Month') }}: {{ __($groupData[0]['month']) }}</span>
        </div>

        <!-- This is the main header that appears in the document flow -->
        <div class="mt-2 d-flex justify-content-center align-items-center w-100" style="gap: 50px; text-align: center;">
            <span>{{ __('Study Class') }}: {{ $groupData[0]['study_class'] }}</span>
            <span>&nbsp;&nbsp;&nbsp;&nbsp;</span>
            <span>{{ __('Group') }}: {{ $groupName }}</span>
            <span>&nbsp;&nbsp;&nbsp;&nbsp;</span>
            <span>{{ __('Month') }}: {{ __($groupData[0]['month']) }}</span>
        </div>

        <table class="attendance-table">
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
    </div>

    @if(!$loop->last)
        <div style="page-break-after: always;"></div>
    @endif
@endforeach

@include('admin.pages.reports.print.footer')

@push('styles')
    <style>
        @media print {
            /* Show the fixed header when printing */
            .print-header {
                display: block !important;
            }
            
            /* Add margin to prevent content from being hidden behind the fixed header */
            body {
                margin-top: 50px;
            }
            
            /* Ensure tables break properly */
            .attendance-table {
                page-break-inside: auto;
            }
            .attendance-table tr {
                page-break-inside: avoid;
                page-break-after: auto;
            }
            .attendance-table thead {
                display: table-header-group;
            }
            .attendance-table tfoot {
                display: table-footer-group;
            }
        }
    </style>
@endpush