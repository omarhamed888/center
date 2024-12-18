@extends('admin.layouts.master')
@section('page_title', __('New Exam Enrollment'))
@section('breadcrumb')
    @include('admin.partials.breadcrumb', ['breads' => [__('Exam Enrollments'), __('New Exam Enrollment')]])
@endsection

@section('content')
    <div class="row">
        <div class="col-lg-12 col-md-12">
            <div class="card">
                <div class="card-body">
                    <form method="POST" action="{{ route('admin.exam-grade.store') }}" enctype="multipart/form-data" autocomplete="nop" data-parsley-validate>
                        @csrf
                        @livewire('exam-details')
                    </form>
                </div>
            </div>
        </div>
    </div>
@endsection



