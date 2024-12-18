@extends('admin.layouts.master')
@section('page_title', __('Edit Exam Enrollment'))
@section('breadcrumb')
    @include('admin.partials.breadcrumb', ['breads' => [__('Exam Enrollments'), __('Edit Exam Enrollment')]])
@endsection

@section('content')
    <div class="row">
        <div class="col-lg-12 col-md-12">
            <div class="card">
                <div class="card-body">
                    <form method="POST" action="{{ route('admin.exam-grade.update', $examEnrollment->id) }}" enctype="multipart/form-data" autocomplete="off" data-parsley-validate>
                        @csrf
                        @method('PUT')


                    </form>
                </div>
            </div>
        </div>
    </div>
@endsection
