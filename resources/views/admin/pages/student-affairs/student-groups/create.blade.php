@extends('admin.layouts.master')
@section('page_title', __('New Students Group'))
@section('breadcrumb')
    @include('admin.partials.breadcrumb', ['breads' => [__('Students Groups'), __('New Students Group')]])
@endsection

@push('css')
    <link href="{{asset('assets/admin')}}/plugins/fileuploads/css/fileupload.css" rel="stylesheet" type="text/css"/>
@endpush

@section('content')
        <div class="row">
            <div class="col-lg-12 col-md-12">
                <div class="card">
                    <div class="card-body">
                        <form method="POST" action="{{ route(auth()->getDefaultDriver().'.student-groups.store') }}" enctype="multipart/form-data" autocomplete="nop" data-parsley-validate>
                            @csrf
                            <div class="modal-body row m-2">
                                <div class="container">
                                    @livewire('admin.students-search')
                                    
                                </div>
                            </div>
                        </form>
                    </div>
                </div>
            </div>
        </div>
    </div>
</div>
@endsection
