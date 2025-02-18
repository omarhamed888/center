@extends('admin.layouts.master')
@section('page_title', __('New Exam Enrollment'))
@section('breadcrumb')
    @include('admin.partials.breadcrumb', ['breads' => [__('Exam Enrollments'), __('New Exam Enrollment')]])
@endsection

@push('css')
    <link href="{{asset('assets/admin')}}/plugins/fileuploads/css/fileupload.css" rel="stylesheet" type="text/css"/>
@endpush

@section('content')
        <form method="POST" action="{{ route(auth()->getDefaultDriver().'.exam-enrollment.store') }}" enctype="multipart/form-data" autocomplete="nop" data-parsley-validate>
                @csrf
                <div class="col-lg-12 col-md-12 row">
                    @livewire('admin.create-exam-enrollment')
                    <!-- <div class="card col-4">
                        <div class="card-body">
                            <div class="col-12">
                                <div class="form-group">
                                    <label>{{__('Image')}}</label>
                                    <input type="file" name="image" class="dropify" data-default-file="" >
                                </div>
                            </div>
                        </div>
                    </div> -->
                </div>
            </form>

    </div>
</div>
@endsection

@push('js')
	<script src="{{asset('assets/admin')}}/plugins/jquery-ui/ui/widgets/datepicker.js"></script>
    <script src="{{asset('assets/admin')}}/plugins/fileuploads/js/{{app()->getLocale()}}/fileupload.js"></script>
    <script src="{{asset('assets/admin')}}/plugins/fileuploads/js/{{app()->getLocale()}}/file-upload.js"></script>

	<script type="text/javascript">
		$('.fc-datepicker').datepicker({
			showOtherMonths: true,
			selectOtherMonths: true,
			dateFormat: "yy-mm-dd",
			autoclose: true
		});
	</script>
@endpush

