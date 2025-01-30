@extends('admin.layouts.master')
@section('page_title', __('Edit Group Schedules'))
@section('breadcrumb')
    @include('admin.partials.breadcrumb', ['breads' => [__('Settings'), __('Edit Group Schedules')]])
@endsection

@push('css')
    <link rel="stylesheet" href="{{asset('assets/admin')}}/plugins/timepicker/jquery.datetimepicker.min.css">
@endpush

@section('content')
        <div class="row">
            <div class="col-lg-12 col-md-12">
                <div class="card">
                    <div class="card-body">
                        <form method="POST" id="my-form-id" action="{{route(auth()->getDefaultDriver().'.group-schedules.update', [$group_id, $subject_id])}}" enctype="multipart/form-data" autocomplete="nop">
                            @csrf
                            @method('PUT')
                            <livewire:admin.create-edit-group-schedule :group_id='$group_id' :subject_id='$subject_id' />
                        </form>
                    </div>
                </div>
            </div>
        </div>
    </div>
</div>
@endsection

@push('js')
    <script src="{{asset('assets/admin')}}/plugins/timepicker/jquery.datetimepicker.full.min.js"></script>

    <script type="text/javascript">
        $('.timepicker').datetimepicker({
            format: 'H:i',
            datepicker: false,
            step: 15,
            autoclose: true
        });
    </script>
@endpush
