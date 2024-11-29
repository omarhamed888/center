@extends('admin.layouts.master')
@section('page_title', __('Update Role'))
@section('breadcrumb')
    @include('admin.partials.breadcrumb', ['breads' => [__('Roles'), __('Update Role')]])
@endsection

@section('content')
        <div class="row">
            <div class="col-lg-12 col-md-12">
                <div class="card">
                    <div class="card-body">
                        <livewire:adminroleauthmodule::edit-role :role_id="$role_id" />
                    </div>
                </div>
            </div>
        </div>
    </div>
</div>
@endsection

@push('js')
    <script type="text/javascript">
        $('.all').on('click', function() {
            if (this.checked) {
                $('.cc').each(function() {
                    this.checked = true;
                    $('#error-checkbox2').html('');
                });
            } else {
                $('.cc').each(function() {
                    this.checked = false;
                });
            }
        });

        $('.cc').on('click', function() {
            if ($('.cc:checked').length === $('.cc').length) {
                $('.all').prop('checked', true);
            } else {
                $('.all').prop('checked', false);
            }
        });
    </script>
@endpush