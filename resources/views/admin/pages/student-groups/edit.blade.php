@extends('admin.layouts.master')
@section('page_title', __('Edit Students Group'))
@section('breadcrumb')
    @include('admin.partials.breadcrumb', ['breads' => [__('Students Groups'), __('Edit Students Group')]])
@endsection

@push('css')
    <link href="{{asset('assets/admin')}}/plugins/fileuploads/css/fileupload.css" rel="stylesheet" type="text/css"/>
@endpush

@section('content')
    <div class="row">
        <div class="col-lg-12 col-md-12">
            <div class="card">
                <div class="card-body">
                    <div class="container">
                        @livewire('students-search', ['groupId' => $group->id])
                    </div>
                </div>
            </div>
        </div>
    </div>
@endsection
