<div>
	<div wire:loading wire:target="getGroupData" class="text-center mg-b-20 mb-4 mt-2 w-100">
        <div class="spinner-border" role="status">
            <span class="sr-only">{{__('Loading...')}}</span>
        </div>
    </div>
    <div class="row mr-1">
	    <div class="col-4">
	        <div class="form-group">
	            <label class="form-label">{{__('Academic Years')}}</label>
	            <select class="form-control" wire:model="academic_year_id" wire:change="getMonthsBetween" name="academic_year_id" required>
	            	@if (!$editMode)
	                	<option value="">{{__('Select')}}</option>
	            	@endif
	                @foreach ($academicYears as $academicYear)
	                    <option value="{{$academicYear->id}}">{{$academicYear->name}}</option>
	                @endforeach
	            </select>
	        </div>
	    </div>

	    <div class="col-3">
	        <div class="form-group">
	            <label class="form-label">{{__('Billing Month')}}</label>
	            <select class="form-control" wire:model="billingMonth" wire:change="getTeacherBilling" name="billing_month" required>
	            	@if (!$editMode)
	                	<option value="">{{__('Select')}}</option>
	            	@endif
	                @foreach ($billingMonths as $key => $month)
	                    <option value="{{$month}}">{{$month}}</option>
	                @endforeach
	            </select>
	        </div>
	    </div>
	</div>

    @if ($groups)
    <div class="col-12 mt-3">
    	<div class="mb-3 col-6 p-0">
	        <input
	            type="text"
	            class="form-control"
	            placeholder="{{__('Search by name or code ...')}}"
	            wire:model.live="search"
	        />
	    </div>
	    <div class="table-responsive mt-3">
			<table class="table table-bordered mg-b-0 text-md-nowrap">
				<thead>
					<tr>
						<th>{{__('Name (Code)')}}</th>
						<th>{{__('Payment Type')}}</th>
						<th>{{__('Group')}}</th>
						<th>{{__('Billing Month')}}</th>
						<th>{{__('Payment Date')}}</th>
						<th>{{__('Amount')}}</th>
						{{-- <th width="10%">{{__('Paid')}}</th> --}}
						<th width="10%">{{__('Bonus')}}</th>
						<th width="10%">{{__('Discounted')}}</th>
						<th width="10%">{{__('Total')}}</th>
						<th>{{__('Status')}}</th>
					</tr>
				</thead>
				<tbody>
					@foreach ($groups as $group)
						<tr class="{{(!empty($results) && !in_array($group->teacher_id, $results))?'d-none':''}}">
							<th scope="row">{{$group->teacher->name}} ({{$group->teacher->code}})</th>
							<td>{{$group->name}}</td>
							<td>{{$billingMonth}}</td>
							<td>{{$payment_date[$group->id]}}</td>
							<td>
								{{$group->payment_teacher}}
								<input type="hidden" name="amount[{{$group->id}}]" value="{{$group->payment_teacher}}">
								<input type="hidden" name="teacher_id[{{$group->id}}]" value="{{$group->teacher_id}}">
								<input type="hidden" name="paid[{{$group->id}}]" value="{{$paid[$group->id]}}">
								<input type="hidden" name="payment_type[{{$group->id}}]" value="{{$payment_type[$group->id]}}">
							</td>
							{{-- <td>
								<input 
									wire:model="paid.{{ $group->id }}" 
									class="form-control" 
									type="number" 
									step="0.5" 
									min="0"
									max="{{$group->payment_teacher}}" 
									name="paid[{{$group->id}}]" 
									wire:keyup.debounce.300ms="changePaidPayment({{$group->id}})"
									required >
							</td> --}}
							<td>{{__($payment_type[$group->id])}}</td>
							<td>
								<input 
									wire:model="bonus.{{ $group->id }}" 
									class="form-control" 
									type="number" 
									step="0.5" 
									min="0"
									name="bonus[{{$group->id}}]" 
									wire:keyup.debounce.300ms="changeBonusPayment({{$group->id}})"
									required >
							</td>
							<td>
								<input 
									wire:model="discounted.{{ $group->id }}" 
									class="form-control" 
									type="number" 
									step="0.5" 
									min="0"
									max="{{$group->payment_teacher}}" 
									name="discounted[{{$group->id}}]" 
									wire:keyup.debounce.300ms="changeDiscountedPayment({{$group->id}})"
									required >
							</td>
							<td>{{$paid[$group->id]}}</td>
							<td>
								<select 
									wire:model="status.{{ $group->id }}" 
									wire:change="changeStatus({{$group->id}})"
									class="form-control" 
									name="payment_status_id[{{$group->id}}]" 
									required >
									@foreach ($statuses as $status)
										<option value="{{$status->id}}">{{$status->name}}</option>
									@endforeach
								</select>
							</td>
						</tr>
					@endforeach
				</tbody>
			</table>
		</div>
	</div>
	<div class="mt-5">
	    @include('adminroleauthmodule::includes.save-buttons')
    </div>
    @endif
</div>

@push('js')
    <script type="text/javascript">
        Livewire.on('alert',(data)=>{
            var data = data[0];
            toastr[data.type](data.message);
        });
    </script>
@endpush
