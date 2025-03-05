@include('admin.pages.reports.print.header')

<style>
    .card {
        border: 2px solid #000000;
        padding: 15px;
        margin-bottom: 20px;
        height: 150px;
        display: flex;
        flex-direction: column;
        justify-content: center;
        overflow: auto;
    }
    .card-title {
        text-align: center;
        margin-bottom: 10px;
    }
    .info-table {
        width: 100%;
    }
    .info-table td {
        padding: 4px 0;
    }
    .info-table td:first-child {
        width: 40%;
        font-weight: bold;
    }
    .row {
        width: 100%;
        overflow: hidden;
    }
    .col-md-6 {
        width: 48%;
        margin-left: 2%;
        float: left;
        box-sizing: border-box;
    }
    .row .col-md-6:not(:last-child) {
    margin-right: 2%;
}
    .page-break {
        page-break-after: always; 
    }
</style>

<div class="container">
    @php
        $studentsArray = $data->toArray(); // Convert Collection to array
        $chunks = array_chunk($studentsArray, 8); // Split data into chunks of 8 students (4 rows)
        $count = 0;
    @endphp
    @foreach($chunks as $chunk)
        <div class="row">
            @foreach($chunk as $student)
                <div class="col-md-6">
                    <div class="card">
                        <h5 class="card-title">{{ $student['name'] }}</h5>
                        <table class="info-table">
                            <tr>
                                <td>{{ __('User Name') }}</td>
                                <td>{{ $student['user_name'] }}</td>
                            </tr>
                            <tr>
                                <td>{{ __('Code') }}</td>
                                <td>{{ $student['code'] }}</td>
                            </tr>
                            <tr>
                                <td>{{ __('Password') }}</td>
                                <td>123456789</td>
                            </tr>
                        </table>
                    </div>
                </div>
                @php $count++; @endphp
                @if($count % 2 == 0 && $count % 8 != 0)
                    </div><div class="row">
                @endif
            @endforeach
        </div>
        @if(!$loop->last)
            <div class="page-break"></div>
        @endif
    @endforeach
</div>

@include('admin.pages.reports.print.footer')