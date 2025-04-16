@include('admin.pages.reports.print.header')

@foreach($data->groupBy('group') as $groupName => $groupData)
    <div style="page-break-inside: avoid;">
        <!-- This header will appear at the start of each group -->
        <div class="mt-2 d-flex justify-content-center align-items-center w-100" style="gap: 50px; text-align: center;">
            <span>{{ __('Study Class') }}: {{ $groupData[0]['study_class'] }}</span>
            <span>&nbsp;&nbsp;&nbsp;&nbsp;</span>
            <span>{{ __('Group') }}: {{ $groupName }}</span>
            <span>&nbsp;&nbsp;&nbsp;&nbsp;</span>
            <span>{{ __('Month') }}: {{ __($groupData[0]['month']) }}</span>
        </div>

        <!-- Create a wrapper table that will handle page breaks -->
        <table style="width: 100%; page-break-inside: auto;">
            <thead>
                <!-- This header will repeat on each page -->
                <tr style="display: none;">
                    <th colspan="26" style="text-align: center; border: none; padding: 10px 0;">
                        <div style="display: flex; justify-content: center; gap: 50px;">
                            <span>{{ __('Study Class') }}: {{ $groupData[0]['study_class'] }}</span>
                            <span>{{ __('Group') }}: {{ $groupName }}</span>
                            <span>{{ __('Month') }}: {{ __($groupData[0]['month']) }}</span>
                        </div>
                    </th>
                </tr>
                <!-- Your regular table header -->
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
    </div>

    @if(!$loop->last)
        <div style="page-break-after: always;"></div>
    @endif
@endforeach

@include('admin.pages.reports.print.footer')

@push('styles')
<style>
    @media print {
        /* Force the repeating header to be visible */
        table thead tr {
            display: table-row !important;
        }
        
        /* Ensure proper spacing */
        body {
            margin-top: 0;
        }
        
        /* Prevent row breaking */
        tr {
            page-break-inside: avoid;
        }
    }
</style>
@endpush