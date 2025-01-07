@extends('admin.layouts.master')

@section('page_title', __("Schedules Report"))
@section('breadcrumb')
    @include('admin.partials.breadcrumb', ['breads' => [__('Reports'), __('Schedules Report')]])
@endsection

@include('admin.partials.datatable-plugins')

@section('content')
        <div class="card">
            <div class="card-header">
                <h4 class="card-title">{{ __('Schedules Report') }}</h4>
            </div>
            <div class="card-body">
                <div class="table-responsive">
                    <table class="table text-md-nowrap" id="example1">
                        <thead>
                            <tr>
                                <th class="border-bottom-0">{{__('Name')}}</th>
                                <th class="border-bottom-0">{{__('Classroom')}}</th>
                                <th class="border-bottom-0">{{__('Teacher')}}</th>
                                <th class="border-bottom-0">{{__('Day')}}</th>
                                <th class="border-bottom-0">{{__('From')}}</th>
                                <th class="border-bottom-0">{{__('To')}}</th>
                            </tr>
                        </thead>
                        <tbody></tbody>
                    </table>
                </div>
            </div>
        </div>
    </div>
</div>
@endsection

@push('js')
    <script type="text/javascript">
        $(function() {
            $('#example1').DataTable({
                processing: true,
                serverSide: true,
                responsive: true,
                info: true,
                paging: false,
                language: {
                    url: languageUrl,
                },
                "lengthMenu": [[10, 25, 50], [10, 25, 50]],
                "pageLength": 10,
                ajax: {
                    dataType: "JSON",
                    type: "GET",
                    url: '{{ route(auth()->getDefaultDriver().".schedules") }}',
                    error: function (xhr, error, code) {
                        console.log(xhr, code);
                    }
                },
                columns: [
                    { data: 'group.name', name: 'group.name' },
                    { data: 'classroom', name: 'classroom' },
                    { data: 'teacher', name: 'teacher' },
                    { data: 'day', name: 'day' },
                    { data: 'start_time', name: 'start_time' },
                    { data: 'end_time', name: 'end_time' },
                ],
                dom: '<"row" <"col-sm-12 col-md-4"l><"col-sm-12 col-md-8"Bf>>rtip',
                buttons: [
                    'copy', 'csv', 'excel', 'pdf', 'print'
                ],
                order: [],
            });
        });
    </script>
@endpush
