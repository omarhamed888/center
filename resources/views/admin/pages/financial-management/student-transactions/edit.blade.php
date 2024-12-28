@extends('admin.layouts.master')
@section('page_title', __('Edit Student Transaction'))
@section('breadcrumb')
    @include('admin.partials.breadcrumb', ['breads' => [__('Financial Management'), __('Edit Student Transaction')]])
@endsection

@section('content')
        <div class="row">
            <div class="col-lg-12 col-md-12">
                <div class="card">
                    <div class="card-body">
                        <form method="POST" action="{{ route(auth()->getDefaultDriver().'.student-transactions.update', $transaction->id) }}" enctype="multipart/form-data" autocomplete="nop" data-parsley-validate>
                            @csrf
                            @method('PUT')
                            <livewire:admin.transaction-system.student-group-transaction :transactionId='$transaction->id' />
                        </form>
                    </div>
                </div>
            </div>
        </div>
    </div>
</div>
@endsection
