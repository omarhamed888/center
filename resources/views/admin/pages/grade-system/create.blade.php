@extends('admin.layouts.master')
@section('page_title', __('Suject\'s Grades'))
@section('breadcrumb')
    @include('admin.partials.breadcrumb', ['breads' => [__('Settings'), __('Suject\'s Grades')]])
@endsection

@section('content')
        <div class="row">
            <div class="col-lg-12 col-md-12">
                <div class="card">
                    <div class="card-body">
                        <livewire:admin.grade-system.create-grade />
                    </div>
                </div>
            </div>
        </div>
    </div>
</div>
@endsection
