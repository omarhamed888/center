@include('admin.pages.reports.print.header')

@foreach($data->groupBy('group') as $groupName => $groupData)
    <div class="group-container">
        <!-- Main header (visible in HTML) -->
        <div class="group-header">
            <span>{{ __('Study Class') }}: {{ $groupData[0]['study_class'] }}</span>
            <span>{{ __('Group') }}: {{ $groupName }}</span>
            <span>{{ __('Month') }}: {{ __($groupData[0]['month']) }}</span>
        </div>

        <!-- Repeating header for print (hidden in HTML) -->
        <div class="print-header">
            <span>{{ __('Study Class') }}: {{ $groupData[0]['study_class'] }}</span>
            <span>{{ __('Group') }}: {{ $groupName }}</span>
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
                    @if(($index + 1) % 25 == 0)  <!-- Adjust this number based on your rows per page -->
                        <tr class="page-break-row">
                            <td colspan="26"></td>  <!-- colspan should match total columns -->
                        </tr>
                    @endif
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
        .group-header {
            text-align: center;
            margin: 15px 0;
            display: flex;
            justify-content: center;
            gap: 50px;
        }
        
        .print-header {
            display: none;
        }
        
        .page-break-row {
            page-break-after: always;
            height: 0;
            visibility: hidden;
        }
        
        @media print {
            .group-header {
                display: none;
            }
            
            .print-header {
                display: block;
                position: fixed;
                top: 0;
                left: 0;
                right: 0;
                text-align: center;
                padding: 10px;
                background: white;
                border-bottom: 1px solid #ddd;
                z-index: 100;
            }
            
            body {
                margin-top: 60px !important;
            }
            
            .attendance-table {
                page-break-inside: auto;
            }
            
            .attendance-table tr {
                page-break-inside: avoid;
            }
            
            .group-container {
                page-break-after: avoid;
            }
        }
    </style>
@endpush