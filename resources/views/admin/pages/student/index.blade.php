@extends('admin.layouts.master')
@section('page_title', __("Students"))
@section('breadcrumb')
	@include('admin.partials.breadcrumb', ['breads' => [__('Admins & users'), __('Students')]])
@endsection

@push('css')
    <link href="{{asset('assets/admin')}}/plugins/fileuploads/css/fileupload.css" rel="stylesheet" type="text/css"/>
@endpush

@include('admin.partials.datatable-plugins')

@section('content')
		<div class="row row-sm">
			<div class="col-xl-12">
				<div class="card mg-b-20">
					<div class="card-header pb-0">
						<div class="d-flex justify-content-between">
							<h4 class="card-title mg-b-0">{{__('Students Table')}}</h4>
							<i class="mdi mdi-dots-horizontal text-gray"></i>
						</div>
					</div>
					<div class="card-body">
						<div class="table-responsive">
                            <a href="{{route(auth()->getDefaultDriver().'.students.create')}}" class="btn btn-success mg-b-20">{{__('Add Student')}} <i class="typcn typcn-plus"></i></a>
                            <a href="javascript:void(0);" data-toggle="modal" data-target="#excel" class="btn btn-success mg-b-20">{{__('Upload Excel')}} <i class="typcn typcn-plus"></i></a>
							<table class="table text-md-nowrap" id="example1">
								<thead>
									<tr>
										<th class="border-bottom-0">{{__('ID')}}</th>
										<th class="border-bottom-0">{{__('Code')}}</th>
										<th class="border-bottom-0">{{__('Name')}}</th>
										<th class="border-bottom-0">{{__('User Name')}}</th>
										<th class="border-bottom-0">{{__('Phone')}}</th>
										<th class="border-bottom-0">{{__('Role')}}</th>
										<th class="border-bottom-0">{{__('Active')}}</th>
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

<div class="modal" id="excel" data-backdrop="true" data-keyboard="false" tabindex="-1" aria-labelledby="staticBackdropLabel" aria-hidden="true">
    <div class="modal-dialog modal-dialog-centered" role="document">
        <div class="modal-content modal-content-demo">
            <div class="modal-header">
                <h4 class="modal-title" id="excelLabel">{{ __("Upload Excel") }}</h4>
            </div>
            <form action="{{route(auth()->getDefaultDriver().'.upload-excel')}}" method="POST" enctype="multipart/form-data" data-parsley-validate>
                @csrf
                <div class="modal-body">
                    <div class="form-group">
                        <input type="file" class="dropify" name="excel_file" id="file" required>
                    </div>
                    <small class="text-danger"><strong>{{__('Hint: ')}}</strong>{{__('If you leave the code field blank, a new record will be added. If you want to update a student\'s data, enter his code.')}}</small>
                </div>
                <div class="modal-footer">
                    <button type="submit" class="btn btn-primary">{{ __("Upload File") }}</button>
                    <a href="{{ asset('assets/admin/excel-sheet/upload-students.xlsx') }}" class="btn btn-info" download>
                        {{ __("Download Sample") }}
                    </a>
                </div>
            </form>
        </div>
    </div>
</div>

<div class="modal" id="errorModal" data-backdrop="static" data-keyboard="false" tabindex="-1" aria-labelledby="errorModalLabel" aria-hidden="true">
    <div class="modal-dialog modal-dialog-centered modal-dialog-scrollable" role="document">
        <div class="modal-content modal-content-demo">
            <div class="modal-header">
                <h4 class="modal-title" id="errorModalLabel">{{ __("Import Errors") }}</h4>
            </div>
            <div class="modal-body">
                <table class="table table-bordered">
                    <thead>
                        <tr>
                            <th>{{__('Row')}}</th>
                            <th>{{__('Error')}}</th>
                        </tr>
                    </thead>
                    <tbody>
                        @if (session('import_errors'))
                            @foreach (session('import_errors') as $error)
                                <tr>
                                    <td>{{ $error['row'] }}</td>
                                    <td>{{ $error['error'] }}</td>
                                </tr>
                            @endforeach
                        @endif
                    </tbody>
                </table>
            </div>
            <div class="modal-footer">
                <button type="button" class="btn ripple btn-danger" data-dismiss="modal">{{ __('Close') }}</button>
            </div>
        </div>
    </div>
</div>
@endsection

@push('js')
    <script src="{{asset('assets/admin')}}/plugins/fileuploads/js/{{app()->getLocale()}}/fileupload.js"></script>
    <script src="{{asset('assets/admin')}}/plugins/fileuploads/js/{{app()->getLocale()}}/file-upload.js"></script>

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
                ajax: '{{ route(auth()->getDefaultDriver().'.students.index') }}',
                columns: [
                	{ data: 'id', name: 'id', visible: false },
                    { data: 'code', name: 'code' },
                    { data: 'name', name: 'name' },
                    { data: 'user_name', name: 'user_name' },
                    { data: 'phone', name: 'phone' },
                    { data: 'role', name: 'role' },
                    { data: 'active', name: 'active', orderable: false, searchable: false },
                    { data: 'actions', name: 'actions', orderable: false, searchable: false }
                ],
                dom: '<"row" <"col-sm-12 col-md-4"l><"col-sm-12 col-md-8"Bf>>rtip',
		        buttons: [
		            'copy', 'csv', 'excel', 'pdf', 'print'
		        ],
		        order: [],
            });
        });
	</script>

	<script>
        @if (session('import_errors'))
            $(document).ready(function () {
                $('#errorModal').modal('show');
                @php
                    session()->forget('import_errors');
                @endphp
            });
        @endif
    </script>
@endpush
