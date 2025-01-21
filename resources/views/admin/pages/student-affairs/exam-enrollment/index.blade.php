@extends('admin.layouts.master')
@section('page_title', __("Exam Enrollments"))
@section('breadcrumb')
	@include('admin.partials.breadcrumb', ['breads' => [__('Exam Enrollments'), __('Exam Enrollments')]])
@endsection

@include('admin.partials.datatable-plugins')

@section('content')
		<div class="row row-sm">
			<div class="col-xl-12">
				<div class="card mg-b-20">
					<div class="card-header pb-0">
						<div class="d-flex justify-content-between">
							<h4 class="card-title mg-b-0">{{__('Exames Table')}}</h4>
							<i class="mdi mdi-dots-horizontal text-gray"></i>
						</div>
					</div>
					<div class="card-body">
						<div class="table-responsive">
							<a href="{{route(auth()->getDefaultDriver().'.exam-enrollment.create')}}" class="btn btn-success mg-b-20">{{__('Add Exame')}} <i class="typcn typcn-plus"></i></a>
							<a href="javascript:void(0);" data-toggle="modal" data-target="#excel" class="btn btn-success mg-b-20">{{__('Upload Grades Excel')}} <i class="typcn typcn-plus"></i></a>
                            <table class="table text-md-nowrap" id="example1">
								<thead>
									<tr>
										<th class="border-bottom-0">{{__('ID')}}</th>
										<th class="border-bottom-0">{{__('Name')}}</th>
                                        <th class="border-bottom-0">{{__('Date')}}</th>
                                        <th class="border-bottom-0">{{__('Group')}}</th>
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
                <h4 class="modal-title" id="excelLabel">{{ __("Upload Grades") }}</h4>
            </div>
            <form action="{{ route(auth()->getDefaultDriver() . '.download-excel') }}" method="POST" enctype="multipart/form-data">
                @csrf
                <div class="modal-body">
                    <div class="form-group">
                        <label for="test_id">{{ __('Select Exam') }}</label>
                        <select name="test_id" id="test_id" class="form-control" required>
                            <option value="">{{ __('Select an Exam') }}</option>
                            @foreach ($exams as $exam)
                                <option value="{{ $exam->id }}">{{ $exam->name }} ({{ $exam->test_date }})</option>
                            @endforeach
                        </select>
                    </div>
                </div>
                <div class="modal-footer">
                    <button type="submit" class="btn btn-primary">{{ __("Upload File") }}</button>
                    <a href="{{ asset('assets/admin/excel-sheet/download-grades-sheet.xlsx') }}" class="btn btn-info" download>
                        {{ __("Download Sample") }}
                    </a>
                </div>
            </form>
        </div>
    </div>
</div>
<!-- <div class="modal" id="excel" data-backdrop="true" data-keyboard="false" tabindex="-1" aria-labelledby="staticBackdropLabel" aria-hidden="true">
    <div class="modal-dialog modal-dialog-centered" role="document">
        <div class="modal-content modal-content-demo">
            <div class="modal-header">
                <h4 class="modal-title" id="excelLabel">{{ __("Upload Grades") }}</h4>
            </div>
            <form action="{{route(auth()->getDefaultDriver().'.upload-excel')}}" method="POST" enctype="multipart/form-data">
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
</div> -->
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
                ajax: '{{ route(auth()->getDefaultDriver().'.exam-enrollment.index') }}',
                columns: [
                    { data: 'id', name: 'id', visible: false },
                    { data: 'name', name: 'name' },
                    { data: 'test_date', name: 'test_date' },
                    { data: 'group.name', name: 'group.name' },
                    { data: 'actions', name: 'actions', orderable: false, searchable: false },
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

