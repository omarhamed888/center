@extends('admin.layouts.master')
@section('page_title', __('Edit Teachers'))
@section('breadcrumb')
    @include('admin.partials.breadcrumb', ['breads' => [__('Teachers'), __('Edit Teachers')]])
@endsection

@push('css')
    <link href="{{asset('assets/admin')}}/plugins/fileuploads/css/fileupload.css" rel="stylesheet" type="text/css"/>
@endpush

@section('content')
        <div class="row">
            <div class="col-lg-12 col-md-12">
                <div class="card">
                    <div class="card-body">
                        <form method="POST" action="{{route(auth()->getDefaultDriver().'.teachers.update', $teacher->id)}}" enctype="multipart/form-data" autocomplete="nop" data-parsley-validate>
                            @csrf
                            @method('PUT')
                            <div class="modal-body row m-2">
                                <div class="col-12">
                                    <div class="form-group">
                                        <label>{{__('Image')}}</label>
                                        <input type="file" accept="image/*" name="image" class="dropify" data-default-file="{{$teacher->image}}" data-show-remove="false">
                                    </div>
                                </div>
                                <div class="col-6">
                                    <div class="form-group">
                                        <label class="form-label">{{__('Name')}} <span class="tx-danger">*</span></label>
                                        <input class="form-control" name="name" placeholder="{{__('Enter Name')}}" required type="text" value="{{$teacher->name}}">
                                    </div>
                                </div>
                                <div class="col-6">
                                    <div class="form-group">
                                        <label class="form-label">{{__('User Name')}} <span class="tx-danger">*</span></label>
                                        <input class="form-control" name="user_name" placeholder="{{__('Enter User Name')}}" required type="text" value="{{$teacher->user_name}}">
                                    </div>
                                </div>
                                <div class="col-6">
                                    <div class="form-group">
                                        <label class="form-label">{{__('Phone')}} <span class="tx-danger">*</span></label>
                                        <input class="form-control" name="phone" placeholder="{{__('Enter Phone')}}" required type="text" data-parsley-pattern="^[\d\+\-\.\(\)\/\s]*$" value="{{$teacher->phone}}">
                                    </div>
                                </div>
                                <div class="col-6">
                                    <div class="form-group">
                                        <label class="form-label">{{__('WhatsApp No.')}} <span class="tx-danger">*</span></label>
                                        <input class="form-control" name="whatsapp" placeholder="{{__('Enter WhatsApp No.')}}" required type="text" data-parsley-pattern="^[\d\+\-\.\(\)\/\s]*$" value="{{$teacher->whatsapp}}">
                                    </div>
                                </div>
                                <div class="col-6">
                                    <div class="form-group">
                                        <label class="form-label">{{__('Address')}}</label>
                                        <input class="form-control" name="address" placeholder="{{__('Enter Address')}}" type="text" value="{{$teacher->address}}">
                                    </div>
                                </div>
                                <div class="col-6">
                                    <div class="form-group">
                                        <label class="form-label">{{__('National ID')}}</label>
                                        <input class="form-control" name="national_id" placeholder="{{__('Enter National ID')}}" type="text" value="{{$teacher->national_id}}">
                                    </div>
                                </div>
                                <div class="col-6">
                                    <div class="form-group">
                                        <label class="form-label">{{__('Email')}}</label>
                                        <input class="form-control" name="email" placeholder="{{__('Enter Email')}}" type="email" value="{{$teacher->email}}">
                                    </div>
                                </div>
                                <div class="col-6">
                                    <div class="form-group">
                                        <label class="form-label">{{__('Roles')}} <span class="tx-danger">*</span></label>
                                        <select class="form-control" name="role" required>
                                            <option value="">{{__('Select')}}</option>
                                            @foreach ($roles as $role)
                                                <option value="{{$role->name}}" {{$role->name==($teacher->role->name??'')?'selected':''}}>{{$role->name}}</option>
                                            @endforeach
                                        </select>
                                    </div>
                                </div>
                                <div class="col-6">
                                    <div class="form-group">
                                        <label class="form-label">{{__('Password')}} <span class="tx-info"><small>{{__('Leave password empty if you want to keep it.')}}</small></span></label>
                                        <input type="password" class="form-control" name="password" placeholder="{{__('New Password')}}" minlength="8" autocomplete="new-password">
                                        <small>{{__('8 characters minimum')}}</small>
                                    </div>
                                </div>
                                <div class="col-6">
                                    <div class="form-group">
                                        <label class="form-label">{{__('Confirm Password')}} </label>
                                        <input type="password" placeholder="{{__('Re-Enter Password')}}" class="form-control" name="password_confirmation" minlength="8">
                                    </div>
                                </div>
                                <div class="col-6">
                                    <div class="form-group">
                                        <label class="form-label">{{__('Salary Type')}}</label>
                                        <div class="row mt-3">
                                            <div class="col-lg-6">
                                                <label class="rdiobox">
                                                    <input required {{ $teacher->employment_type == 'full_time' ? 'checked' : '' }} name="employment_type" value="full_time" type="radio">
                                                    <span>{{__('Full Time')}}</span>
                                                </label>
                                            </div>
                                            <div class="col-lg-6">
                                                <label class="rdiobox">
                                                    <input required {{ $teacher->employment_type == 'part_time' ? 'checked' : '' }} name="employment_type" value="part_time" type="radio">
                                                    <span>{{__('Part Time')}}</span>
                                                </label>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                                <div class="col-6">
                                    <div class="form-group">
                                        <label class="form-label">{{ __('Salary') }}</label>
                                        <input type="number" step="0.5" class="form-control" name="salary" placeholder="{{ __('Enter Salary') }}" value="{{ $teacher->salary }}">
                                    </div>
                                </div>
                                <div class="col-12">
                                    <div class="form-group">
                                        <label class="form-label">{{__('Notes')}} </label>
                                        <textarea rows="4" placeholder="{{__('Enter Notes')}}" class="form-control" name="notes" >{{$teacher->notes}}</textarea>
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
    <script src="{{asset('assets/admin')}}/plugins/fileuploads/js/{{app()->getLocale()}}/fileupload.js"></script>
    <script src="{{asset('assets/admin')}}/plugins/fileuploads/js/{{app()->getLocale()}}/file-upload.js"></script>
@endpush