@extends('admin.layouts.master')
@section('page_title', __('Edit Expences'))
@section('breadcrumb')
    @include('admin.partials.breadcrumb', ['breads' => [__('Expenceses'), __('Edit Expences')]])
@endsection

@push('css')
    <link href="{{asset('assets/admin')}}/plugins/fileuploads/css/fileupload.css" rel="stylesheet" type="text/css"/>
@endpush

@section('content')
        <div class="row">
            <div class="col-lg-12 col-md-12">
                <div class="card">
                    <div class="card-body">
                        <form method="POST" action="{{ route(auth()->getDefaultDriver().'.expences.update', $finance->id) }}" enctype="multipart/form-data" autocomplete="off" data-parsley-validate>
                            @csrf
                            @method('PUT')

                            <div class="modal-body m-2">
                                <div class="col-md-6">
                                    <label for="name">{{__('Date')}}</label>
                                    <div class="input-group">
                                        <div class="input-group-prepend">
                                            <div class="input-group-text">
                                                <i class="typcn typcn-calendar-outline tx-24 lh--9 op-6"></i>
                                            </div>
                                        </div>
                                        <input class="form-control fc-datepicker" placeholder="YYYY-MM-DD" type="text" data-parsley-errors-container="#date" name="finance_date" value="{{ old('finance_date', $finance->finance_date) }}">
                                    </div>
                                    <div id="date"></div>
                                </div>

                                <div class="row m-1">
                                    <div class="col-6">
                                        <div class="form-group">
                                            <label class="form-label">{{ __('Value') }} <span class="tx-danger">*</span></label>
                                            <input class="form-control" name="value" placeholder="{{ __('Enter Expences Value') }}" required step=".5" type="number" value="{{ old('value', $finance->value) }}">
                                        </div>
                                    </div>

                                    <div class="col-6">
                                        <div class="form-group">
                                            <label class="form-label">{{ __('Expences Type') }} <span class="tx-danger">*</span></label>
                                            <select class="form-control" name="expenses_type_id" required>
                                                <option value="">{{ __('Select Expences Type') }}</option>
                                                @foreach ($expensesTypes as $expensesType)
                                                    <option value="{{ $expensesType->id }}" {{ old('expenses_type_id', $finance->expenses_type_id) == $expensesType->id ? 'selected' : '' }}>
                                                        {{ $expensesType->name }}
                                                    </option>
                                                @endforeach
                                            </select>
                                        </div>
                                    </div>
                                </div>

                                <div class="col-12">
                                    <div class="form-group">
                                        <label class="form-label">{{ __('Note') }}</label>
                                        <textarea class="form-control" name="note" placeholder="{{ __('Enter your note') }}" rows="4">{{ old('note', $finance->note) }}</textarea>
                                    </div>
                                </div>
                            </div>

                            @include('adminroleauthmodule::includes.save-buttons')
                        </form>
                    </div>
                </div>
            </div>
        </div>
    </div>
</div>
@endsection

@push('js')
	<script src="{{asset('assets/admin')}}/plugins/jquery-ui/ui/widgets/datepicker.js"></script>

	<script type="text/javascript">
		$('.fc-datepicker').datepicker({
			showOtherMonths: true,
			selectOtherMonths: true,
			dateFormat: "yy-mm-dd",
			autoclose: true
		});
	</script>
@endpush
