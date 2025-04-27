@extends('admin.layouts.master')
@section('page_title', __("Group Sessions"))
@section('breadcrumb')
	@include('admin.partials.breadcrumb', ['breads' => [__('Student Affairs Department'), __('Group Sessions')]])
@endsection

@push('css')
	<style type="text/css">
		#ui-datepicker-div {
			z-index: 999999 !important;
		}
		.xdsoft_datetimepicker {
			z-index: 999999 !important;
		}
	</style>
    <link rel="stylesheet" href="{{asset('assets/admin')}}/plugins/timepicker/jquery.datetimepicker.min.css">
@endpush

@include('admin.partials.datatable-plugins')

@section('content')
			<div class="row row-sm">
				<div class="col-xl-12">
					<div class="card mg-b-20">
						<div class="card-header pb-0">
							<div class="d-flex justify-content-between">
								<h4 class="card-title mg-b-0">{{__('Group Sessions Table')}}</h4>
								<i class="mdi mdi-dots-horizontal text-gray"></i>
							</div>
						</div>
						<div class="card-body">
							<div class="table-responsive">
								<a href="javascript:void(0);" data-toggle="modal" data-target="#modal-add" class="btn btn-success mg-b-20">{{__('Add Group Session')}} <i class="typcn typcn-plus"></i></a>
								<table class="table text-md-nowrap" id="group-sessions-table">
									<thead>
										<tr>
											<th>{{__('ID')}}</th>
											<th>{{__('Session Date Time')}}</th>
											<th>{{__('Group')}}</th>
											<th>{{__('Teacher')}}</th>
											<th>{{__('Subject')}}</th>
											<th>{{__('Actions')}}</th>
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
	</div>
	@include('admin.pages.student-affairs.group-sessions.modals.create')
	@include('admin.pages.student-affairs.group-sessions.modals.edit')
@endsection

@push('js')
<script src="{{asset('assets/admin')}}/plugins/jquery-ui/ui/widgets/datepicker.js"></script>
<script src="{{asset('assets/admin')}}/plugins/timepicker/jquery.datetimepicker.full.min.js"></script>

<script type="text/javascript">
    $(function() {
        $('.fc-datepicker').datepicker({
            showOtherMonths: true,
            selectOtherMonths: true,
            dateFormat: "yy-mm-dd",
            autoclose: true
        });

        $('.timepicker').datetimepicker({
            format: 'H:i',
            datepicker: false,
            step: 15,
            autoclose: true
        });

        $('#group-sessions-table').DataTable({
            processing: true,
            serverSide: true,
            responsive: true,
            ajax: {
                url: '{{ route(auth()->getDefaultDriver().'.group-sessions.index') }}',
                type: 'GET'
            },
            columns: [
                { data: 'id', name: 'id', visible: false },
                { data: 'session_date', name: 'session_date' },
                { data: 'group_name', name: 'group.name' },
                { data: 'teacher_name', name: 'teacher.name' },
                { data: 'subject_name', name: 'subject.name' },
                { data: 'actions', name: 'actions', orderable: false, searchable: false }
            ],
            order: [[0, 'desc']],
            dom: '<"row" <"col-sm-12 col-md-4"l><"col-sm-12 col-md-8"Bf>>rtip',
            buttons: [
                'copy', 'csv', 'excel', 'pdf', 'print'
            ],
            language: {
                url: languageUrl,
            },
            lengthMenu: [[10, 25, 50], [10, 25, 50]],
            pageLength: 10
        });
    });
</script>
@endpush