@extends('admin.layouts.master')
@section('page_title', __("Edit Total Grade Ratting"))
@section('breadcrumb')
	@include('admin.partials.breadcrumb', ['breads' => [__('Settings'), __('Edit Total Grade Ratting')]])
@endsection

@section('content')
        <form method="POST" action="{{ route(auth()->getDefaultDriver().'.total-grades.update', $grade->id) }}" enctype="multipart/form-data" autocomplete="off" data-parsley-validate>
            @csrf
            @method('PUT')
            <div class="col-lg-12 col-md-12 row">
                @livewire('admin.create-edit-total-grades', ['gradeId' => $grade->id])
            </div>
        </div>
    </div>
</form>
@endsection