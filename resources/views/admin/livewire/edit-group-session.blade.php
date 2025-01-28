<div>
	<div wire:loading class="text-center mg-b-20 mb-4 mt-2 w-100">
        <div class="spinner-border" role="status">
            <span class="sr-only">{{__('Loading...')}}</span>
        </div>
    </div>
	@if ($modalData)
	<form method="POST" action="{{route(auth()->getDefaultDriver().'.group-sessions.update', $modalData->id)}}" enctype="multipart/form-data" autocomplete="nop" data-parsley-validate x-data x-init="
            $nextTick(() => initializeDateTimePicker());
        ">
		@csrf
        @method('PUT')
		<div class="modal-body">
	        <div class="row m-2">
	            <div class="col-md-6">
	                <div class="form-group">
	                    <label for="group_id">{{__('Group')}}</label>
	                    <select class="form-control" name="group_id" required>
	                    	<option value="{{$modalData->group->id}}" selected>{{$modalData->group->name}}</option>
	                    </select>
	                </div>
	            </div>
				<div class="col-6">
					<div class="form-group">
						<label class="form-label">{{ __('Subject') }}</label>
						<select class="form-control" wire:model="subject_id" name="subject_id" required>
							<option value="{{$modalData->group->id}}" selected>{{$modalData->subject->name}}</option>
						</select>
					</div>
				</div>
	            <div class="col-md-6">
	            	<label for="start_date">{{__('Start Date')}}</label>
					<div class="input-group">
						<div class="input-group-prepend">
							<div class="input-group-text">
								<i class="typcn typcn-calendar-outline tx-24 lh--9 op-6"></i>
							</div>
						</div>
						<input class="form-control fc-datepicker" placeholder="YYYY-MM-DD" type="text" data-parsley-errors-container="#start_date" name="start_date" value="{{$modalData->session_date->format('Y-m-d')}}">
					</div>
					<div id="start_date"></div>
				</div>
				<div class="col-md-6">
	            	<label for="start_time">{{__('Start Time')}}</label>
					<div class="input-group">
						<div class="input-group-prepend">
							<div class="input-group-text">
								<i class="typcn typcn-time tx-24 lh--9 op-6"></i>
							</div>
						</div>
						<input placeholder="{{__('Enter Start Time')}}" class="form-control timepicker" type="text" name="start_time" data-parsley-errors-container="#start_time" value="{{$modalData->session_date->format('H:i')}}">
					</div>
					<div id="start_time"></div>
				</div>
				<div class="col-md-12 mt-3">
					<small class="text-info">{{__('Do not choose start date or start time if you want to use current date time.')}}</small>
				</div>
	        </div>
	    </div>
		<div class="modal-footer">
			<button class="btn ripple btn-primary" type="submit">{{__('Save')}}</button>
			<button class="btn ripple btn-secondary" data-dismiss="modal" type="button">{{__('Close')}}</button>
		</div>
	</form>
	@endif
</div>

@push('js')
    <script type="text/javascript">
        Livewire.on('modalShow',()=>{
            $('#modal-edit').modal('show');
            initializeDatePicker();
        });
    </script>

    <script type="text/javascript">
         function initializeDatePicker() {
            setTimeout(() => {
	            $('.fc-datepicker').datepicker({
	                showOtherMonths: true,
	                selectOtherMonths: true,
	                dateFormat: "yy-mm-dd",
	                autoclose: true
	            });
	        }, 50);
        }
    </script>

    <script type="text/javascript">
        function initializeDateTimePicker() {
            $('.timepicker').datetimepicker({
	            format: 'H:i',
	            datepicker: false,
	            step: 15,
	            autoclose: true
	        });
        }
    </script>
@endpush