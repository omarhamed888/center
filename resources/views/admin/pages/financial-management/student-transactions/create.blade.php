@extends('admin.layouts.master')
@section('page_title', __('Add Student Transaction'))
@section('breadcrumb')
    @include('admin.partials.breadcrumb', ['breads' => [__('Financial Management'), __('Add Student Transaction')]])
@endsection

@push('css')
<link href="{{asset('assets/admin')}}/plugins/select2/css/select2.min.css" rel="stylesheet">
<style type="text/css">
    .select2-container {
        width: 100% !important;
    }
</style>
@endpush

@section('content')
        <div class="row">
            <div class="col-lg-12 col-md-12">
                <div class="card">
                    <div class="card-body">
                        <div class="panel panel-primary tabs-style-2">
                            <div class=" tab-menu-heading">
                                <div class="tabs-menu1">
                                    <!-- Tabs -->
                                    <ul class="nav panel-tabs main-nav-line">
                                        <li><a href="#tab4" class="nav-link" data-toggle="tab">{{__('Pay By Group')}}</a></li>
                                        <li><a href="#tab5" class="nav-link" data-toggle="tab">{{__('Pay By Student')}}</a></li>
                                    </ul>
                                </div>
                            </div>
                            <div class="panel-body tabs-menu-body main-content-body-right border">
                                <div class="tab-content">
                                    <div class="tab-pane" id="tab4">
                                        <form method="POST" action="{{ route(auth()->getDefaultDriver().'.student-transactions.store') }}" enctype="multipart/form-data" autocomplete="nop" data-parsley-validate>
                                            @csrf
                                            <livewire:admin.transaction-system.student-group-transaction />
                                        </form>
                                    </div>
                                    <div class="tab-pane" id="tab5">
                                        <form method="POST" action="{{ route(auth()->getDefaultDriver().'.store-student-transaction') }}" enctype="multipart/form-data" autocomplete="nop" data-parsley-validate>
                                            @csrf
                                            <livewire:admin.transaction-system.student-transaction />
                                        </form>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    </div>
</div>
@endsection

@push('js')
<script src="{{asset('assets/admin')}}/plugins/select2/js/select2.full.min.js"></script>
<script src="{{asset('assets/admin')}}/plugins/select2/js/i18n/ar.js"></script>

<script type="text/javascript">
    $('a[data-toggle="tab"]').on('show.bs.tab', function(e) {
        localStorage.setItem('activeTab', $(e.target).attr('href'));
    });

    var activeTab = localStorage.getItem('activeTab')??'tab4';
    if(activeTab){
        if ( $('a[href="' + activeTab + '"]').length > 0) {
            $('.panel-tabs a[href="' + activeTab + '"]').tab('show');
        } else {
            activeTab = "#tab4";
            $('.panel-tabs a[href="' + activeTab + '"]').tab('show');
        }
        var element = $('.panel-tabs a[href="' + activeTab + '"]');
    }
</script>
@endpush
