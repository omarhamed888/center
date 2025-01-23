@extends('admin.layouts.master')
@section('page_title', __('Edit Exam Enrollment'))
@section('breadcrumb')
    @include('admin.partials.breadcrumb', ['breads' => [__('Exam Enrollments'), __('Edit Exam Enrollment')]])
@endsection

@push('css')
    <link href="{{asset('assets/admin')}}/plugins/fileuploads/css/fileupload.css" rel="stylesheet" type="text/css"/>
@endpush

@section('content')
        <form method="POST" action="{{ route(auth()->getDefaultDriver().'.exam-enrollment.update', $examEnrollment->id) }}" enctype="multipart/form-data" autocomplete="off" data-parsley-validate>
            @csrf
            @method('PUT')
            @livewire('admin.create-exam-enrollment', ['examEnrollmentId' => $examEnrollment->id])
        </form>
    </div>
</div>
@endsection

@push('js')
    <script src="{{ asset('assets/admin/plugins/jquery-ui/ui/widgets/datepicker.js') }}"></script>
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