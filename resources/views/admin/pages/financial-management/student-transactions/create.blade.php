@extends('admin.layouts.master')
@section('page_title', __('Add Student Transaction'))
@section('breadcrumb')
    @include('admin.partials.breadcrumb', ['breads' => [__('Financial Management'), __('Add Student Transaction')]])
@endsection

@section('content')
        <div class="row">
            <div class="col-lg-12 col-md-12">
                <div class="card">
                    <div class="card-body">
                        <form method="POST" action="{{ route(auth()->getDefaultDriver().'.student-transactions.store') }}" enctype="multipart/form-data" autocomplete="nop" data-parsley-validate>
                            @csrf
                            <livewire:admin.transaction-system.student-group-transaction />
                        </form>
                    </div>
                </div>
            </div>
        </div>
    </div>
</div>
@endsection
