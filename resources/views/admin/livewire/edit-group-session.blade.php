<div>
	<div class="modal-body">
		<div class="row m-2">
			<div class="col-md-6">
				<div class="form-group">
					<label for="group_id">{{__('Group')}}</label>
					<select class="form-control" name="group_id" wire:change="fetchSubjects($event.target.value)" required>
						<option value="">{{__('Select')}}</option>
						@foreach ($groups as $group)
							<option value="{{$group->id}}">{{$group->name}}</option>
						@endforeach
					</select>
				</div>
			</div>
			<div class="col-6">
                <div class="form-group">
                    <label class="form-label">{{ __('Subject') }}</label>
                    <select class="form-control" wire:model="subject_id" name="subject_id" required>
                        <option value="">{{ __('Select Subject') }}</option>
                        @foreach($subjects as $subject)
                            <option value="{{ $subject->id }}" {{ $subject->id == $subject_id ? 'selected' : '' }}>{{ $subject->name }}</option>
                        @endforeach
                    </select>
                </div>
            </div>
			<div class="col-md-6">
				<label for="name">{{__('Start Date')}}</label>
				<div class="input-group">
					<div class="input-group-prepend">
						<div class="input-group-text">
							<i class="typcn typcn-calendar-outline tx-24 lh--9 op-6"></i>
						</div>
					</div>
					<input class="form-control fc-datepicker" placeholder="YYYY-MM-DD" type="text" data-parsley-errors-container="#start_date" name="start_date">
				</div>
				<div id="start_date"></div>
			</div>
			<div class="col-md-6">
				<label for="name">{{__('Start Time')}}</label>
				<div class="input-group">
					<div class="input-group-prepend">
						<div class="input-group-text">
							<i class="typcn typcn-time tx-24 lh--9 op-6"></i>
						</div>
					</div>
					<input placeholder="{{__('Enter Start Time')}}" class="form-control timepicker" type="text" name="start_time" data-parsley-errors-container="#start_time">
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