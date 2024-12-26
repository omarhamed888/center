@extends('admin.layouts.master')
@section('page_title', __('New Exam Grade'))
@section('breadcrumb')
    @include('admin.partials.breadcrumb', ['breads' => [__('Exam Grades'), __('New Exam Grade')]])
@endsection

@section('content')
        <div class="row">
            <div class="col-lg-12 col-md-12">
                <div class="card">
                    <div class="card-body">
                        <form method="POST" action="{{ route(auth()->getDefaultDriver().'.exam-grade.store') }}" enctype="multipart/form-data" autocomplete="nop" data-parsley-validate>
                            @csrf
                            @livewire('admin.exam-details')
                        </form>
                    </div>
                </div>
            </div>
        </div>
    </div>
</div>
@endsection



