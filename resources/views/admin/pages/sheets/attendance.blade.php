@extends('admin.layouts.master')
@section('page_title', __("Attendance Sheet"))
@section('breadcrumb')
    @include('admin.partials.breadcrumb', ['breads' => [__('Sheets'), __('Attendance Sheet')]])
@endsection

@include('admin.partials.datatable-plugins')

@section('content')
        <div class="row">
            <div class="col-lg-12 col-md-12">
                <div class="card">
                    <div class="card-body">
                        @livewire('admin.sheets.attendance-sheet')
                    </div>
                </div>
            </div>
        </div>
    </div>
</div>
@endsection

