<div>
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

	<div wire:loading wire:target="getTeacherBilling" class="text-center mg-b-20 mb-4 mt-2 w-100">
        <div class="spinner-border" role="status">
            <span class="sr-only">{{__('Loading...')}}</span>
        </div>
    </div>

    @if ($rows)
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
						<th>{{__('Group')}} / {{__('Subject')}}</th>
						<th>{{__('Payment Date')}}</th>
						<th>{{__('Amount')}}</th>
						<th width="10%">{{__('Bonus')}}</th>
						<th width="10%">{{__('Discounted')}}</th>
						<th width="10%">{{__('Total')}}</th>
						<th>{{__('Status')}}</th>
					</tr>
				</thead>
				<tbody>
					@foreach($rows as $index => $row)
					<input type="hidden" name="teacher_id[]" value="{{$row['teacher_id']}}">
					<input type="hidden" name="group_id[]" value="{{$row['group_id']}}">
					<input type="hidden" name="subject_id[]" value="{{$row['subject_id']}}">
					<input type="hidden" name="payment_type[]" value="{{$row['payment_type']}}">
					<input type="hidden" name="paid[]" value="{{$row['amount'] + $row['bonus'] - $row['discounted']}}">
					<input type="hidden" name="amount[]" value="{{$row['amount']}}">
						<tr class="{{(!empty($results) && !in_array($row['teacher_id'], $results))?'d-none':''}}">
							<th scope="row">{{$row['teacher_name']}} ({{$row['teacher_code']}})</th>
							<td>{{__($row['payment_type'])}}</td>
							<td>{{$row['group_name']}} / {{$row['subject_name']}}</td>
							<td>{{__($row['payment_date'])}}</td>
							<td>{{number_format($row['amount'], 2)}}</td>
							<td>
								<input 
									wire:model="rows.{{ $index }}.bonus" 
									class="form-control" 
									type="number" 
									step="0.5" 
									min="0"
									name="bonus[]" 
									wire:keyup.debounce.300ms="changeBonusPayment({{$index}})"
									required >
							</td>
							<td>
								<input 
									wire:model="rows.{{ $index }}.discounted" 
									class="form-control" 
									type="number" 
									step="0.5" 
									min="0"
									max="{{$row['amount']}}" 
									name="discounted[]" 
									wire:keyup.debounce.300ms="changeDiscountedPayment({{$index}})"
									required >
							</td>
							<td>{{number_format($row['amount'] + $row['bonus'] - $row['discounted'], 2)}}</td>
							<td>
								<select 
									wire:model="rows.{{ $index }}.status" 
									class="form-control" 
									name="payment_status_id[]"
									wire:change="changeStatus({{$index}})" 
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
