@extends('admin.layouts.master')
@section('page_title', __('Edit Exam Grade'))
@section('breadcrumb')
    @include('admin.partials.breadcrumb', ['breads' => [__('Exam Grades'), __('Edit Exam Grade')]])
@endsection

@section('content')
        <div class="row">
            <div class="col-lg-12 col-md-12">
                <div class="card">
                    <div class="card-body">
                        <form method="POST" action="{{ route(auth()->getDefaultDriver().'.exam-grade.update', $studentGrade->id) }}" enctype="multipart/form-data" autocomplete="off" data-parsley-validate>
                            @csrf
                            @method('PUT')
                            @livewire('admin.exam-details', ['examId' => $exam->id])
                        </form>
                    </div>
                </div>
            </div>
        </div>
    </div>
</div>
@endsection
