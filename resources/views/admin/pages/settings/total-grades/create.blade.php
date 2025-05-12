@extends('admin.layouts.master')
@section('page_title', __("Add Total Grade Ratting"))
@section('breadcrumb')
	@include('admin.partials.breadcrumb', ['breads' => [__('Settings'), __('Add Total Grade Ratting')]])
@endsection

@section('content')
        <form method="POST" action="{{ route(auth()->getDefaultDriver().'.total-grades.store') }}" enctype="multipart/form-data" autocomplete="nop" data-parsley-validate>
                @csrf
                <div class="col-lg-12 col-md-12 row">
                    @livewire('admin.create-edit-total-grades')
                </div>
            </form>

    </div>
</div>
@endsection

