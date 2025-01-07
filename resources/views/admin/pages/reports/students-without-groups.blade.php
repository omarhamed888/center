@extends('admin.layouts.master')

@section('page_title', __("Students Without Groups Report"))
@section('breadcrumb')
    @include('admin.partials.breadcrumb', ['breads' => [__('Reports'), __('Students Without Groups Report')]])
@endsection

@include('admin.partials.datatable-plugins')

@section('content')
        <div class="card">
            <div class="card-header">
                <h4 class="card-title">{{ __('Students Without Groups Report') }}</h4>
            </div>
            <div class="card-body">
                <div class="table-responsive">
                    <table class="table text-md-nowrap" id="example1">
                        <thead>
                            <tr>
                                <th class="border-bottom-0">{{__('Code')}}</th>
                                <th class="border-bottom-0">{{__('Name')}}</th>
                                <th class="border-bottom-0">{{__('Email')}}</th>
                                <th class="border-bottom-0">{{__('Phone')}}</th>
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
			        url: '{{ route(auth()->getDefaultDriver().".students-without-groups") }}',
			        data: [],
			        async: true,
			        error: function (xhr, error, code) {
			            console.log(xhr, code);
			        }
			    },
                columns: [
                    {data: 'code', name: 'code' },
                    {data: 'name', name: 'name'},
                    {data: 'email', name: 'email'},
                    {data: 'phone', name: 'phone'},
                ],
                dom: '<"row" <"col-sm-12 col-md-4"l><"col-sm-12 col-md-8"Bf>>rtip',
                buttons: [
                    'copy', 'csv', 'excel', 'print', 'pdf',
                ],
                order: [],
            });
        });
    </script>
@endpush
