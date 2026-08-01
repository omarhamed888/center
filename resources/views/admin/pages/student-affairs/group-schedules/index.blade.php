@extends('admin.layouts.master')
@section('page_title', __("Group Schedules"))
@section('breadcrumb')
	@include('admin.partials.breadcrumb', ['breads' => [__('Settings'), __('Group Schedules')]])
@endsection

@include('admin.partials.datatable-plugins')

@section('content')
		<div class="row row-sm">
			<div class="col-xl-12">
				<div class="card mg-b-20">
					<div class="card-header pb-0">
						<div class="d-flex justify-content-between">
							<h4 class="card-title mg-b-0">{{__('Group Schedules Table')}}</h4>
							<i class="mdi mdi-dots-horizontal text-gray"></i>
						</div>
					</div>
					<div class="card-body">
						<div class="table-responsive">
							<a href="{{ route(auth()->getDefaultDriver().'.group-schedules.create') }}" class="btn btn-success mg-b-20">{{__('Add Group Schedules')}} <i class="typcn typcn-plus"></i></a>
							<table class="table text-md-nowrap" id="example1">
								<thead>
									<tr>
										<th class="border-bottom-0">{{__('ID')}}</th>
										<th class="border-bottom-0">{{__('Group')}}</th>
										<th class="border-bottom-0">{{__('Teacher')}}</th>
                                        <th class="border-bottom-0">{{__('Subject')}}</th>
                                        <th class="border-bottom-0">{{__('Study Class')}}</th>
										<th class="border-bottom-0">{{__('Day')}}</th>
										<th class="border-bottom-0">{{__('Time')}}</th>
                                        <th class="border-bottom-0">{{__('Classroom')}}</th>
										<th class="border-bottom-0">{{__('Actions')}}</th>
									</tr>
								</thead>
								<tbody></tbody>
							</table>
						</div>
					</div>
				</div>
			</div>
		</div>
	</div>
	<!-- Container closed -->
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
        		paging: true,
        		language: {
			        url: languageUrl,
			    },
                "lengthMenu": [ [10, 25, 50], [10, 25, 50] ],
        		"pageLength": 10,
                ajax: {
			        dataType: "JSON",
			        type: "GET",
			        url: '{{ route(auth()->getDefaultDriver().'.group-schedules.index') }}',
			        data: [],
			        async: true,
			        error: function (xhr, error, code) {
			            console.log(xhr, code);
			        }
			    },
                columns: [
                	{ data: 'id', name: 'id', visible: false },
					{ data: 'group.name', name: 'group.name', defaultContent: @json(__('N/A')) },
                    { data: 'teacher_name', name: 'teacher_name', defaultContent: @json(__('N/A')) },
					{ data: 'subject_name', name: 'subject_name', defaultContent: @json(__('N/A')) },
					{ data: 'group.study_class.name', name: 'group.study_class.name', defaultContent: @json(__('N/A')) },
					{ data: 'day', name: 'day' },
					{ data: 'start_time', name: 'start_time' },
                    { data: 'group.classroom.name', name: 'group.classroom.name', defaultContent: @json(__('N/A')) },
                    { data: 'actions', name: 'actions', orderable: false, searchable: false }
                ],
                dom: '<"row" <"col-sm-12 col-md-4"l><"col-sm-12 col-md-8"Bf>>rtip',
		        buttons: [
		            'copy', 'csv', 'excel', 'pdf', 'print'
		        ],
		        order: [[0, 'desc']],
            });
        });
	</script>
@endpush
