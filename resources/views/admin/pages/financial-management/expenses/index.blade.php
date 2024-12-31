@extends('admin.layouts.master')
@section('page_title', __("Expenceses"))
@section('breadcrumb')
	@include('admin.partials.breadcrumb', ['breads' => [__('Financial Management'), __('Expenceses')]])
@endsection

@include('admin.partials.datatable-plugins')

@section('content')
		<div class="row row-sm">
			<div class="col-xl-12">
				<div class="card mg-b-20">
					<div class="card-header pb-0">
						<div class="d-flex justify-content-between">
							<h4 class="card-title mg-b-0">{{__('Expenceses Table')}}</h4>
							<i class="mdi mdi-dots-horizontal text-gray"></i>
						</div>
					</div>
					<div class="card-body">
						<div class="table-responsive">
							<a href="{{route(auth()->getDefaultDriver().'.expences.create')}}" class="btn btn-success mg-b-20">{{__('Add Expences')}} <i class="typcn typcn-plus"></i></a>
							<table class="table text-md-nowrap" id="example1">
								<thead>
									<tr>
										<th class="border-bottom-0">{{__('ID')}}</th>
										<th class="border-bottom-0">{{__('Name')}}</th>
                                        <th class="border-bottom-0">{{__('Value')}}</th>
                                        <th class="border-bottom-0">{{__('Date')}}</th>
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
                ajax: '{{ route(auth()->getDefaultDriver().'.expences.index') }}',
                columns: [
                    { data: 'id', name: 'id', visible: false },
                    { data: 'expenses_type.name', name: 'expenses_type.name' },
                    { data: 'value', name: 'value' },
                    { data: 'finance_date', name: 'finance_date' },
                    { data: 'actions', name: 'actions', orderable: false, searchable: false },
                ],
                dom: '<"row" <"col-sm-12 col-md-4"l><"col-sm-12 col-md-8"Bf>>rtip',
                buttons: [
                    'copy', 'csv', 'excel', 'pdf', 'print'
                ],
                order: [[0, 'desc']],
            });
        });

        pdfMake.fonts = {
    Amiri: {
        normal: 'Amiri-Regular.ttf',
        bold: 'Amiri-Bold.ttf',
        italics: 'Amiri-Italic.ttf',
        bolditalics: 'Amiri-BoldItalic.ttf'
    }
};
    </script>
@endpush

