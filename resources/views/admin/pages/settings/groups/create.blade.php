@extends('admin.layouts.master')
@section('page_title', __('New Group'))
@section('breadcrumb')
    @include('admin.partials.breadcrumb', ['breads' => [__('Groups'), __('New Group')]])
@endsection

@push('css')
    <link href="{{asset('assets/admin')}}/plugins/fileuploads/css/fileupload.css" rel="stylesheet" type="text/css"/>
@endpush

@section('content')
        <div class="row">
            <div class="col-lg-12 col-md-12">
                <div class="card">
                    <div class="card-body">
                        <form method="POST" action="{{ route(auth()->getDefaultDriver().'.groups.store') }}" enctype="multipart/form-data" autocomplete="nop" data-parsley-validate>
                            @csrf
                            <div class="modal-body row m-2">
                                <div class="col-6">
                                    <div class="form-group">
                                        <label class="form-label">{{__('Group Name')}} <span class="tx-danger">*</span></label>
                                        <input class="form-control" name="name" placeholder="{{__('Enter Group Name')}}" required type="text" value="{{old('name')}}">
                                    </div>
                                </div>

                                <div class="col-6">
                                    <div class="form-group">
                                        <label class="form-label">{{ __('Academic Years') }} <span class="tx-danger">*</span></label>
                                        <select class="form-control" name="academic_year_id" required>
                                            <option value="">{{ __('Select') }}</option>
                                            @foreach ($academic_years as $academic_year)
                                                <option value="{{ $academic_year->id }}" {{ old('academic_year_id') == $academic_year->id ? 'selected' : '' }}>
                                                    {{ $academic_year->name }}
                                                </option>
                                            @endforeach
                                        </select>
                                    </div>
                                </div>

                                <div class="col-6">
                                    <div class="form-group">
                                        <label class="form-label">{{ __('Study Class') }} <span class="tx-danger">*</span></label>
                                        <select class="form-control" name="study_class_id" required>
                                            <option value="">{{ __('Select Study Class') }}</option>
                                            @foreach ($studyClasses as $studyClass)
                                                <option value="{{ $studyClass->id }}" {{ old('study_class_id') == $studyClass->id ? 'selected' : '' }}>
                                                    {{ $studyClass->name }}
                                                </option>
                                            @endforeach
                                        </select>
                                    </div>
                                </div>

                                <div class="col-6">
                                    <div class="form-group">
                                        <label class="form-label">{{ __('Subject') }} <span class="tx-danger">*</span></label>
                                        <select class="form-control" name="subject_id" required>
                                            <option value="">{{ __('Select Subject') }}</option>
                                            @foreach ($subjects as $subject)
                                                <option value="{{ $subject->id }}" {{ old('subject_id') == $subject->id ? 'selected' : '' }}>
                                                    {{ $subject->name }}
                                                </option>
                                            @endforeach
                                        </select>
                                    </div>
                                </div>

                                <div class="col-6">
                                    <div class="form-group">
                                        <label class="form-label">{{ __('Teacher') }} <span class="tx-danger">*</span></label>
                                        <select class="form-control" name="teacher_id" required>
                                            <option value="">{{ __('Select Teacher') }}</option>
                                            @foreach($teachers as $teacher)
                                                <option value="{{ $teacher->id }}" {{ old('teacher_id') == $teacher->id ? 'selected' : '' }}>{{ $teacher->name }}</option>
                                            @endforeach
                                        </select>
                                    </div>
                                </div>

                                <div class="col-6">
                                    <div class="form-group">
                                        <label class="form-label">{{ __('Classroom') }} <span class="tx-danger">*</span></label>
                                        <select class="form-control" name="classroom_id" required>
                                            <option value="">{{ __('Select Classroom') }}</option>
                                            @foreach ($classrooms as $classroom)
                                                <option value="{{ $classroom->id }}" {{ old('classroom_id') == $classroom->id ? 'selected' : '' }}>
                                                    {{ $classroom->name }}
                                                </option>
                                            @endforeach
                                        </select>
                                    </div>
                                </div>

                                <div class="col-6">
                                    <div class="form-group">
                                        <label class="form-label">{{__('Student Number')}} <span class="tx-danger">*</span></label>
                                        <input class="form-control" name="student_number" placeholder="{{__('Enter Student Number')}}" required type="number" value="{{old('student_number')}}">
                                    </div>
                                </div>

                                <div class="col-6">
                                    <div class="form-group">
                                        <label class="form-label">{{__('Payment Teacher')}} <span class="tx-danger">*</span></label>
                                        <input class="form-control" name="payment_teacher" placeholder="{{__('Enter Payment Teacher')}}" step=".5" required type="number" value="{{old('payment_teacher')}}">
                                    </div>
                                </div>

                                <div class="col-6">
                                    <div class="form-group">
                                        <label class="form-label">{{__('Payment Student')}} <span class="tx-danger">*</span></label>
                                        <input class="form-control" name="payment_student" placeholder="{{__('Enter Payment Student')}}" step=".5" required type="number" value="{{old('payment_student')}}">
                                    </div>
                                </div>

                                @include('adminroleauthmodule::includes.save-buttons')
                        </form>
                    </div>
                </div>
            </div>
        </div>
    </div>
</div>
@endsection
