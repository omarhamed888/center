<div data-parsley-validate x-data x-init="$nextTick(() => initializeDatePicker());">
    <div class="row m-2">
		<div class="col-md-3">
            <label for="name">{{__('Start Date')}}</label>
            <div class="input-group">
                <div class="input-group-prepend">
                    <div class="input-group-text">
                        <i class="typcn typcn-calendar-outline tx-24 lh--9 op-6"></i>
                    </div>
                </div>
                <input class="form-control fc-datepicker" placeholder="YYYY-MM-DD" type="text" wire:model="start_date" id="start_date">
            </div>
        </div>
        <div class="col-md-3">
            <label for="name">{{__('End Date')}} </label>
            <div class="input-group">
                <div class="input-group-prepend">
                    <div class="input-group-text">
                        <i class="typcn typcn-calendar-outline tx-24 lh--9 op-6"></i>
                    </div>
                </div>
                <input class="form-control fc-datepicker" placeholder="YYYY-MM-DD" type="text" wire:model="end_date" id="end_date">
            </div>
        </div>
        
        <div class="col-md-2">
            <label for="auditable_type">{{__('Type')}} </label>
        	<select class="form-control" wire:model="auditable_type" wire:change="getRecords">
        		<option value="all">{{__('All')}}</option>
        		<option value="App\Models\StudentTransactionDetail">{{__('Student Transactions')}}</option>
        		<option value="App\Models\TeacherTransactionDetail">{{__('Teacher Transactions')}}</option>
        		<option value="App\Models\Finance">{{__('Finances')}}</option>
        	</select>
        </div>
        <div class="col-md-2">
            <label for="event">{{__('Event')}} </label>
        	<select class="form-control" wire:model="event" wire:change="getRecords">
        		<option value="all">{{__('All')}}</option>
        		<option value="created">{{__('created')}}</option>
        		<option value="updated">{{__('updated')}}</option>
        		<option value="deleted">{{__('deleted')}}</option>
        	</select>
        </div>
        <div class="col-md-2">
            <label for="event">{{__('Order By')}} </label>
        	<select class="form-control" wire:model="order_by" wire:change="getRecords">
        		<option value="ASC">{{__('ASC')}}</option>
        		<option value="DESC">{{__('DESC')}}</option>
        	</select>
        </div>
    </div>

    <div class="col-md-12 mt-5">
        <div wire:loading wire:target="getRecords" class="text-center mg-b-20 mb-4 mt-2 w-100 no-print">
	        <div class="spinner-border" role="status">
	            <span class="sr-only">{{__('Loading...')}}</span>
	        </div>
	    </div>
        
	    @if($audits && !empty($audits))
			@livewire('admin.reports.print-pdf', ['title' => __('Track Financials Report'), 'view' => 'admin.pages.reports.print.payment-track', 'data' => $audits])
	        <div class="mt-3">
	            <table class="table table-bordered">
	                <thead>
	                    <tr>
	                        <th rowspan="2">{{ __('Date & Time') }}</th>
	                        <th rowspan="2">{{ __('Type') }}</th>
	                        <th rowspan="2">{{ __('User Name') }}</th>
	                        <th rowspan="2">{{ __('Event') }}</th>
	                        <th rowspan="2">{{ __('Name') }}</th>
	                        <th class="text-center" colspan="3">{{ __("Changes") }}</th>
	                    </tr>
	                    <tr>
	                    	<th>{{ __('Field') }}</th>
	                    	<th>{{ __('Old Value') }}</th>
	                        <th>{{ __('New Value') }}</th>
	                    </tr>
	                </thead>
	                <tbody>
	                	@foreach($audits as $key => $audit)
				            @php
				                $changes = $audit->old_values ?? []; 
				                $newChanges = $audit->new_values ?? []; 
				                $rowspan = $audit->event!='deleted'?max(1, count($newChanges)):max(1, count($changes));
				            @endphp
				            <tr>
				                <td rowspan="{{ $rowspan }}">{{ $audit->created_at }}</td>
				                <td rowspan="{{ $rowspan }}">{{ __($types[$audit->auditable_type]) }}</td>
				                <td rowspan="{{ $rowspan }}">{{ $audit->admin_name }}</td>
	                            <td rowspan="{{ $rowspan }}">{{ __($audit->event) }}</td>
				                <td rowspan="{{ $rowspan }}">{{$audit->custom_name}}</td>
			                    @foreach($audit->event!='deleted'?$newChanges:$changes as $field => $newValue)
			                        @if (!$loop->first)
			                            <tr>
			                        @endif
			                        <td>{{ __($field) }}</td>
			                        <td>{{ !in_array($field, $audit->replacable_fields)?($changes[$field] ?? '-'):$audit->old_status }}</td>
			                        @if ($audit->event!='deleted')
			                        	<td>{{ !in_array($field, $audit->replacable_fields)?(is_array($newValue) ? json_encode($newValue) : $newValue):$audit->new_status }}</td>
			                        @else
			                        	<td></td>
			                        @endif
			                        </tr>
			                    @endforeach
				            </tr>
				        @endforeach
	                </tbody>
	            </table>
	            <div class="mt-3">
		        </div>
	        </div>
	    @else
	    	<div class="alert alert-info text-center"><h5><i class="fa fa-info-circle"></i> {{__('No records to show.')}}</h5></div>
	    @endif
	</div>
</div>

@push('js')
	<script type="text/javascript">
        Livewire.on('alert',(data)=>{
            var data = data[0];
            toastr[data.type](data.message);
        });
    </script>

	<script type="text/javascript">
        function initializeDatePicker() {
            $('.fc-datepicker').datepicker({
                showOtherMonths: true,
                selectOtherMonths: true,
                dateFormat: "yy-mm-dd",
                autoclose: true
            }).on('change', function(e) {
		      	var selectedDate = this.value; 
		      	var attribute = $(this).attr('id'); 
		      	Livewire.dispatch('setDate', {date: selectedDate, attribute: attribute});
		    });
        }
    </script>
@endpush