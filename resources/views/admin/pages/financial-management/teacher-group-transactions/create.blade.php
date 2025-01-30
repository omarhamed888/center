@extends('admin.layouts.master')
@section('page_title', __('Add Teachers Transaction'))
@section('breadcrumb')
    @include('admin.partials.breadcrumb', ['breads' => [__('Financial Management'), __('Add Teachers Transaction')]])
@endsection

@push('css')
    <style>
        input[type="number"] {
            -moz-appearance: textfield; 
            appearance: textfield; 
        }

        input[type="number"]::-webkit-inner-spin-button,
        input[type="number"]::-webkit-outer-spin-button {
            -webkit-appearance: none;
            margin: 0;
        }
    </style>
@endpush

@section('content')
        <div class="row">
            <div class="col-lg-12 col-md-12">
                <div class="card">
                    <div class="card-body">
                        <form method="POST" action="{{ route(auth()->getDefaultDriver().'.teacher-group-transactions.store') }}" enctype="multipart/form-data" autocomplete="nop" data-parsley-validate>
                            @csrf
                            <livewire:admin.transaction-system.teacher-group-transaction />
                        </form>
                    </div>
                </div>
            </div>
        </div>
    </div>
</div>
@endsection
