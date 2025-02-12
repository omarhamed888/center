<div>
	<div wire:loading wire:target="getGroupData" class="text-center mg-b-20 mb-4 mt-2 w-100">
        <div class="spinner-border" role="status">
            <span class="sr-only">{{__('Loading...')}}</span>
        </div>
    </div>
    <div class="row row-sm mr-1 mg-b-20">
		<div class="col-lg-4">
            <div class="form-group">
                <label class="form-label">{{__('Study Class')}}</label>
				<select class="form-control" name="study_class" id="study_class" required>
                    <option value="{{ $study_class }}">{{ $study_class->name }}</option>
                </select>
            </div>
        </div>
		
	    <div class="col-lg-4">
	        <div class="form-group">
	            <label class="form-label">{{__('Groups')}}</label>
	            <select class="form-control" wire:model="group_id" name="group_id" required>
	                @foreach ($groups as $group)
	                    <option value="{{$group->id}}">{{$group->name}}</option>
	                @endforeach
	            </select>
	        </div>
	    </div>

	    <div class="col-lg-4 mg-t-20 mg-lg-t-0">
	        <div class="form-group w-100" wire:ignore>
	            <label class="form-label">{{__('Students')}}</label>
	            <select class="form-control" wire:model="student_id" required >
	            	@foreach ($students as $oneStudent)
	            		<option value="{{$oneStudent->id}}">{{$oneStudent->name}}</option>
	            	@endforeach
				</select>
	        </div>
	    </div>
	</div>

    <livewire:admin.group-details :group_id='$group_id' />

    @if(!empty($studentPays))
		<button class="no-print btn btn-primary" wire:click="generatePdf">
			<i class="fas fa-print ml-2"></i>{{__('Print PDF')}}
		</button>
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
							<td>{{ $billingMonth[$studentPay->id] }}</td>
							<td>{{$payment_date[$studentPay->id]->format("Y-m-d")}}</td>
							<td>{{$studentPay->amount}}</td>
							<td>
								<input type="hidden" name="transaction_id[{{$studentPay->id}}]" value="{{$studentPay->id}}">
								<input 
									wire:model="paid.{{ $studentPay->id }}" 
									class="form-control" 
									type="number" 
									step="0.5" 
									min="0"
									max="{{$selectedGroup['payment_student']}}" 
									name="paid[{{$studentPay->id}}]"  
									wire:keyup.debounce.300ms="changePaidPayment(`{{$studentPay->id}}`)"
									required >
							</td>
							<td>
								<input 
									wire:model="remain.{{ $studentPay->id }}" 
									class="form-control" 
									type="number" 
									step="0.5" 
									min="0"
									max="{{$selectedGroup['payment_student']}}"
									name="remain[{{$studentPay->id}}]" 
									wire:keyup.debounce.300ms="changeRemainPayment(`{{$studentPay->id}}`)"
									required >
							</td>
							<td>
								<input 
									wire:model="discounted.{{ $studentPay->id }}" 
									class="form-control" 
									type="number" 
									step="0.5" 
									min="0"
									max="{{$selectedGroup['payment_student']}}"
									name="discounted[{{$studentPay->id}}]" 
									wire:keyup.debounce.300ms="changeDiscountedPayment(`{{$studentPay->id}}`)"
									required >
							</td>
							<td>
								<select 
									wire:model="status.{{ $studentPay->id }}" 
									wire:change="changeStatus(`{{$studentPay->id}}`)"
									class="form-control" 
									name="payment_status_id[{{$studentPay->id}}]" 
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
