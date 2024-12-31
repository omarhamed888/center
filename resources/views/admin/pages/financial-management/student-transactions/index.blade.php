@extends('admin.layouts.master')
@section('page_title', __("Student Transactions"))
@section('breadcrumb')
	@include('admin.partials.breadcrumb', ['breads' => [__('Financial Management'), __('Student Transactions')]])
@endsection

@include('admin.partials.datatable-plugins')

@section('content')
		<div class="row row-sm">
			<div class="col-xl-12">
				<div class="card mg-b-20">
					<div class="card-header pb-0">
						<div class="d-flex justify-content-between">
							<h4 class="card-title mg-b-0">{{__('Student Transactions Table')}}</h4>
							<i class="mdi mdi-dots-horizontal text-gray"></i>
						</div>
					</div>
					<div class="card-body">
						<div class="table-responsive">
							<a href="{{route(auth()->getDefaultDriver().'.student-transactions.create')}}" class="btn btn-success mg-b-20">{{__('Add Transactions By Group')}} <i class="typcn typcn-plus"></i></a>
							<a href="{{route(auth()->getDefaultDriver().'.create-student-transaction')}}" class="btn btn-success mg-b-20">{{__('Add Transactions By Student')}} <i class="typcn typcn-plus"></i></a>
							<table class="table text-md-nowrap" id="example1">
								<thead>
									<tr>
                                        <th class="border-bottom-0">{{__('Billing Month')}}</th>
										<th class="border-bottom-0">{{__('Group Name')}}</th>
                                        <th class="border-bottom-0">{{__('Academic Year')}}</th>
                                        <th class="border-bottom-0">{{__('Total Amount')}}</th>
                                        <th class="border-bottom-0">{{__('Total Discount')}}</th>
                                        <th class="border-bottom-0">{{__('Total Paid')}}</th>
                                        <th class="border-bottom-0">{{__('Total Remain')}}</th>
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
                "lengthMenu": [[10, 25, 50], [10, 25, 50]],
                "pageLength": 10,
                ajax: {
			        dataType: "JSON",
			        type: "GET",
			        url: '{{ route(auth()->getDefaultDriver().'.student-transactions.index') }}',
			        data: [],
			        async: true,
			        error: function (xhr, error, code) {
			            console.log(xhr, code);
			        }
			    },
                columns: [
                    { data: 'billing_month', name: 'billing_month' },
                    { data: 'group.name', name: 'group.name' },
                    { data: 'academic_year.name', name: 'academic_year.name' },
                    { data: 'total_amount', name: 'total_amount' },
                    { data: 'total_discounted', name: 'total_discounted' },
                    { data: 'total_paid', name: 'total_paid' },
                    { data: 'total_remain', name: 'total_remain' },
                    { data: 'actions', name: 'actions', orderable: false, searchable: false },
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

