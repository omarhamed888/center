<div x-data x-init="$nextTick(() => initSelect2Drop());">
	<div wire:loading wire:target="getGroupData" class="text-center mg-b-20 mb-4 mt-2 w-100">
        <div class="spinner-border" role="status">
            <span class="sr-only">{{__('Loading...')}}</span>
        </div>
    </div>
    <div class="row row-sm mr-1 mg-b-20">
	    <div class="col-lg-4">
	        <div class="form-group">
	            <label class="form-label">{{__('Groups')}}</label>
	            <select class="form-control" wire:model="group_id" wire:change="getGroupData" name="group_id" required>
	                @if (!$editMode)
	                	<option value="">{{__('Select')}}</option>
	                @endif
	                @foreach ($groups as $group)
	                    <option value="{{$group->id}}">{{$group->name}}</option>
	                @endforeach
	            </select>
	        </div>
	    </div>

	    <div class="col-lg-4 mg-t-20 mg-lg-t-0">
	        <div class="form-group w-100" wire:ignore>
	            <label class="form-label">{{__('Students')}}</label>
	            <select class="form-control select2 js-example-basic-single" wire:model="student_id" required >
				</select>
	        </div>
	    </div>
	</div>

    <livewire:admin.group-details :group_id='$group_id' />

    @if ($student_id && !$editMode)
    	<div class="col-12 mt-5">
    		<div class="col-lg-4 p-0">
	        	<div class="form-group">
	            	<label class="form-label">{{__('Paid Amount')}}</label>
    				<input 
    					class="form-control" 
    					type="number" 
    					min="0" 
    					max="{{$maxTotal}}" 
    					step="0.5" 
    					wire:model="total" 
    					wire:keyup.debounce.300ms="setPaidMonths" >
    				<small class="text-info">{{__('Max total paid should not be larger than ').$maxTotal}}</small>
				</div>
			</div>
    	</div>
    	
    	@if (($total > 0 || ($total > 0 || array_search(3, $status))))
    		<div class="col-lg-12 table-responsive mt-3">
				<table class="table table-bordered mg-b-0 text-md-nowrap">
					<thead>
						<tr>
							<th>{{__('Billing Month')}}</th>
							<th>{{__('Payment Date')}}</th>
							<th>{{__('Amount')}}</th>
							<th width="15%">{{__('Paid')}}</th>
							<th width="15%">{{__('Remain')}}</th>
							<th width="15%">{{__('Discounted')}}</th>
							<th>{{__('Status')}}</th>
						</tr>
					</thead>
					<tbody>
						@foreach ($results as $result)
							<tr>
								<td>{{$result['month']}}</td>
								<td>{{$payment_date[$result['month']]}}</td>
								<td>{{$payment_student[$result['month']]}}</td>
								<td>
									<input 
										wire:model="paid.{{ $result['month'] }}" 
										class="form-control" 
										type="number" 
										step="0.5" 
										min="0"
										max="{{$selectedGroup['payment_student']}}" 
										name="paid[{{$result['month']}}]"  
										wire:keyup.debounce.300ms="changeStudentPaidPayment(`{{$result['month']}}`)"
										required >
								</td>
								<td>
									<input 
										wire:model="remain.{{ $result['month'] }}" 
										class="form-control" 
										type="number" 
										step="0.5" 
										min="0"
										max="{{$selectedGroup['payment_student']}}"
										name="remain[{{$result['month']}}]" 
										wire:keyup.debounce.300ms="changeStudentRemainPayment(`{{$result['month']}}`)"
										required >
								</td>
								<td>
									<input 
										wire:model="discounted.{{ $result['month'] }}" 
										class="form-control" 
										type="number" 
										step="0.5" 
										min="0"
										max="{{$selectedGroup['payment_student']}}"
										name="discounted[{{$result['month']}}]" 
										wire:keyup.debounce.300ms="changeStudentDiscountedPayment(`{{$result['month']}}`)"
										required >
								</td>
								<td>
									<select 
										wire:model="status.{{ $result['month'] }}" 
										wire:change="changeStudentStatus(`{{$result['month']}}`)"
										class="form-control" 
										name="payment_status_id[{{$result['month']}}]" 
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
	    	<div class="mt-5">
				<input type="hidden" name="academic_year_id" value="{{$selectedGroup['academic_year_id']}}">
				<input type="hidden" name="amount" value="{{$selectedGroup['payment_student']}}">
				<input type="hidden" name="student_id" value="{{$student_id}}">
			    @include('adminroleauthmodule::includes.save-buttons')
		    </div>
    	@endif
    @elseif(!empty($studentPays))
    	<div class="col-lg-12 table-responsive mt-5">
			<table class="table table-bordered mg-b-0 text-md-nowrap">
				<thead>
					<tr>
						<th>{{__('Billing Month')}}</th>
						<th>{{__('Payment Date')}}</th>
						<th>{{__('Amount')}}</th>
						<th width="15%">{{__('Paid')}}</th>
						<th width="15%">{{__('Remain')}}</th>
						<th width="15%">{{__('Discounted')}}</th>
						<th>{{__('Status')}}</th>
					</tr>
				</thead>
				<tbody>
					@foreach ($studentPays as $studentPay)
						<tr>
							<td>{{$studentPay->billing_month}}</td>
							<td>{{$studentPay->payment_date->format("Y-m-d")}}</td>
							<td>{{$studentPay->amount}}</td>
							<td>
								<input 
									wire:model="paid.{{ $studentPay->billing_month }}" 
									class="form-control" 
									type="number" 
									step="0.5" 
									min="0"
									max="{{$selectedGroup['payment_student']}}" 
									name="paid[{{$studentPay->billing_month}}]"  
									wire:keyup.debounce.300ms="changeStudentPaidPayment(`{{$studentPay->billing_month}}`)"
									required >
							</td>
							<td>
								<input 
									wire:model="remain.{{ $studentPay->billing_month }}" 
									class="form-control" 
									type="number" 
									step="0.5" 
									min="0"
									max="{{$selectedGroup['payment_student']}}"
									name="remain[{{$studentPay->billing_month}}]" 
									wire:keyup.debounce.300ms="changeStudentRemainPayment(`{{$studentPay->billing_month}}`)"
									required >
							</td>
							<td>
								<input 
									wire:model="discounted.{{ $studentPay->billing_month }}" 
									class="form-control" 
									type="number" 
									step="0.5" 
									min="0"
									max="{{$selectedGroup['payment_student']}}"
									name="discounted[{{$studentPay->billing_month}}]" 
									wire:keyup.debounce.300ms="changeStudentDiscountedPayment(`{{$studentPay->billing_month}}`)"
									required >
							</td>
							<td>
								<select 
									wire:model="status.{{ $studentPay->billing_month }}" 
									wire:change="changeStudentStatus(`{{$studentPay->billing_month}}`)"
									class="form-control" 
									name="payment_status_id[{{$studentPay->billing_month}}]" 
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
    	<div class="mt-5">
			<input type="hidden" name="academic_year_id" value="{{$selectedGroup['academic_year_id']}}">
			<input type="hidden" name="amount" value="{{$selectedGroup['payment_student']}}">
			<input type="hidden" name="student_id" value="{{$student_id}}">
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

    <script type="text/javascript">
    	function initSelect2Drop() {
			$('.js-example-basic-single').select2({
				language: "{{ app()->getLocale() }}",
				dir: "{{ session()->get('rtl', 1)?'rtl':'ltr' }}"
			});
		}

		$('.js-example-basic-single').on('change', function (e) {
	        @this.set('student_id', e.target.value);
			Livewire.dispatch('getStudentPyments');
	    });

	    Livewire.on('updateSelect2Options', (data) => {
	    	const { students, student_id } = data[0];
		    const $select = $('.js-example-basic-single');
		    $select.empty(); 
		    if (!student_id)
		    	$select.append('<option value="" selected>{{__("Select")}}</option>');
		    students.forEach((option) => {
		        const newOption = new Option(option.name+' ('+option.code+')', option.id, false, false);
		        $select.append(newOption).trigger('change');
		    });
		    $select.select2('destroy');
		    $select.select2();
		    if (student_id) {
			    $select.val(student_id).trigger('change');
				Livewire.dispatch('getStudentPyments');
			}
		});

	    Livewire.on('clearSelect2', () => {
		    const $select = $('.js-example-basic-single');
		    $select.empty(); 
		    $select.select2('destroy');
		    $select.select2();
	    });
    </script>
    @if ($editMode)
	    <script type="text/javascript">
	    	setTimeout(() => {
				Livewire.dispatch('getEditGroupData');
            }, 100);
	    </script>
	@endif
@endpush
