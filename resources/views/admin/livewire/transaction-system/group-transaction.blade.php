<div>
	<div wire:loading wire:target="getGroupData" class="text-center mg-b-20 mb-4 mt-2 w-100">
        <div class="spinner-border" role="status">
            <span class="sr-only">{{__('Loading...')}}</span>
        </div>
    </div>
    <div class="row mr-1">
	    <div class="col-4">
	        <div class="form-group">
	            <label class="form-label">{{__('Groups')}}</label>
	            <select class="form-control" wire:model="group_id" wire:change="getGroupData" name="group_id" required>
	                <option value="">{{__('Select')}}</option>
	                @foreach ($groups as $group)
	                    <option value="{{$group->id}}">{{$group->name}}</option>
	                @endforeach
	            </select>
	        </div>
	    </div>

	    <div class="col-3">
			<div class="form-group">
				<label class="form-label">{{__('Billing Month')}}</label>
				<select class="form-control" wire:model="billingMonth" wire:change="getStudentBilling" name="billing_month" required>
					<option value="">{{__('Select')}}</option>
					@foreach ($billingMonths as $key => $monthName)
						<option value="{{ $key }}">{{ __($monthName) }}</option>
					@endforeach
				</select>
			</div>
		</div>
	</div>

    <livewire:admin.group-details :group_id='$group_id' />

    @if ($students)
		<div class="col-12 mt-5">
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
							<th>{{__('Billing Month')}}</th>
							<th>{{__('Payment Date')}}</th>
							<th>{{__('Amount')}}</th>
							<th width="10%">{{__('Paid')}}</th>
							<th width="10%">{{__('Remain')}}</th>
							<th width="10%">{{__('Discounted')}}</th>
							<th>{{__('Status')}}</th>
							<th width="8%">{{__('Actions')}}</th>
						</tr>
					</thead>
					<tbody>
						@foreach ($students as $student)
							<tr class="{{(!empty($results) && !in_array($student->id, $results))?'d-none':''}}">
								<th scope="row">{{$student->name}} ({{$student->code}})</th>
								<td>{{ __($this->getMonthName($billingMonth)) }}</td>
								<td>{{$payment_date[$student->id]}}</td>
								<td>{{$selectedGroup['payment_student']}}</td>
								<td>
									<input 
										wire:model="paid.{{ $student->id }}" 
										class="form-control" 
										type="number" 
										step="0.5" 
										min="0"
										max="{{$selectedGroup['payment_student']}}" 
										name="paid[{{$student->id}}]" 
										wire:keyup.debounce.300ms="changePaidPayment({{$student->id}})"
										required >
								</td>
								<td>
									<input 
										wire:model="remain.{{ $student->id }}" 
										class="form-control" 
										type="number" 
										step="0.5" 
										min="0"
										max="{{$selectedGroup['payment_student']}}"
										name="remain[{{$student->id}}]" 
										wire:keyup.debounce.300ms="changeRemainPayment({{$student->id}})"
										required >
								</td>
								<td>
									<input 
										wire:model="discounted.{{ $student->id }}" 
										class="form-control" 
										type="number" 
										step="0.5" 
										min="0"
										max="{{$selectedGroup['payment_student']}}" 
										name="discounted[{{$student->id}}]" 
										wire:keyup.debounce.300ms="changeDiscountedPayment({{$student->id}})"
										required >
								</td>
								<td>
									<select 
										wire:model="status.{{ $student->id }}" 
										wire:change="changeStatus({{$student->id}})"
										class="form-control" 
										name="payment_status_id[{{$student->id}}]" 
										required >
										@foreach ($statuses as $status)
											<option value="{{$status->id}}" {{ $status->id == $student->payment_status_id ? 'selected' : '' }}>
												{{$status->name}}
											</option>
										@endforeach
									</select>
								</td>
								<td>
									<button type="button" class="btn btn-sm btn-outline-primary" wire:click="generatePdf({{$student->id}})" title="{{ __('Print Bill') }}">
										<i class="fas fa-print"></i>
									</button>
								</td>
							</tr>
						@endforeach
					</tbody>
				</table>
			</div>
		</div>
		<div class="mt-5">
			<input type="hidden" name="academic_year_id" value="{{$transaction?$transaction->academic_year_id:$selectedGroup['academic_year_id']}}">
			<input type="hidden" name="amount" value="{{$selectedGroup['payment_student']}}">
			
			<div class="row">
				<div class="col-md-6">
					@include('adminroleauthmodule::includes.save-buttons')
				</div>
				<div class="col-md-6 text-right">
					<button type="button" class="btn btn-info" wire:click="generateGroupPdf">
						<i class="fas fa-print"></i> {{ __('Print Group Bill') }}
					</button>
				</div>
			</div>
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
        Livewire.on('showPdf', (data) => {
            const { pdfData, fileName } = data[0];
            const linkSource = `data:application/pdf;base64,${pdfData}`;
            const downloadLink = document.createElement('a');
            downloadLink.href = linkSource;
            downloadLink.download = fileName;
            downloadLink.click();
        });
    </script>
@endpush