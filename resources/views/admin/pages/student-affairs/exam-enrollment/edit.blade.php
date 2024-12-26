@extends('admin.layouts.master')
@section('page_title', __('Edit Exam Enrollment'))
@section('breadcrumb')
    @include('admin.partials.breadcrumb', ['breads' => [__('Exam Enrollments'), __('Edit Exam Enrollment')]])
@endsection

@push('css')
    <link href="{{asset('assets/admin')}}/plugins/fileuploads/css/fileupload.css" rel="stylesheet" type="text/css"/>
@endpush

@section('content')
        <div class="row">
            <div class="col-lg-12 col-md-12">
                <div class="card">
                    <div class="card-body">
                        <form method="POST" action="{{ route(auth()->getDefaultDriver().'.exam-enrollment.update', $examEnrollment->id) }}" enctype="multipart/form-data" autocomplete="off" data-parsley-validate>
                            @csrf
                            @method('PUT')

                            <div class="modal-body m-2">
                                <div class="col-12">
                                    <div class="form-group">
                                        <label>{{__('Image')}}</label>
                                        <input type="file" accept="image/*" name="image"
                                            class="dropify"
                                            data-default-file="{{ $examEnrollment->image }}"
                                            data-show-remove="false">
                                    </div>
                                </div>

                                <div class="row m-1">
                                    <div class="col-md-6">
                                        <label for="test_date">{{ __('Date') }}</label>
                                        <div class="input-group">
                                            <div class="input-group-prepend">
                                                <div class="input-group-text">
                                                    <i class="typcn typcn-calendar-outline tx-24 lh--9 op-6"></i>
                                                </div>
                                            </div>
                                            <input class="form-control fc-datepicker" placeholder="YYYY-MM-DD" type="text" data-parsley-errors-container="#test_date" name="test_date" value="{{ old('test_date', $examEnrollment->test_date) }}">
                                        </div>
                                        <div id="test_date"></div>
                                    </div>

                                    <div class="form-group mb-3 col-6">
                                        <label for="group_id">{{ __('Select Group') }}</label>
                                        <select class="form-control" name="group_id" required>
                                            <option value="">{{ __('Select Group') }}</option>
                                            @foreach($groups as $group)
                                                <option value="{{ $group->id }}" {{ old('group_id', $examEnrollment->group_id) == $group->id ? 'selected' : '' }}>{{ $group->name }}</option>
                                            @endforeach
                                        </select>
                                    </div>
                                </div>

                                <div class="col-6">
                                    <div class="form-group">
                                        <label class="form-label">{{ __('Name') }} <span class="tx-danger">*</span></label>
                                        <input class="form-control" name="name" placeholder="{{ __('Enter Exam Name') }}" required type="text" value="{{ old('name', $examEnrollment->name) }}">
                                    </div>
                                </div>

                                @include('adminroleauthmodule::includes.save-buttons')
                            </div>
                        </form>
                    </div>
                </div>
            </div>
        </div>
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
