<div>
    <div wire:loading class="text-center mg-b-20 mb-4 mt-2 w-100">
        <div class="spinner-border" role="status">
            <span class="sr-only">{{__('Loading...')}}</span>
        </div>
    </div>
    <div class="modal-body row m-2">
        <div class="col-3">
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
       {{--  <div class="col-3">
            <div class="form-group">
                <label class="form-label">{{__('Final Grade')}}</label>
                <input class="form-control" wire:model="final_grade" value="{{$final_grade}}" name="final_grade" placeholder="{{__('Enter Final Grade')}}" required type="number">
            </div>
        </div>
        <div class="col-6">
            <div class="form-group">
                <label class="form-label">{{__('Grading Type')}}</label>
                <div class="row mt-3">
                    <div class="col-lg-6">
                        <label class="rdiobox"><input required wire:model="grading_type" {{$grading_type=='percentage'?'checked':''}} name="grading_type" value="percentage" type="radio"> <span>{{__('Percentage')}}</span></label>
                    </div>
                    <div class="col-lg-6">
                        <label class="rdiobox"><input required wire:model="grading_type" {{$grading_type=='absolute'?'checked':''}} name="grading_type" value="absolute" type="radio"> <span>{{__('Absolute')}}</span></label>
                    </div>
                </div>
            </div>
        </div> --}}

        <div class="w-100">
            <div class="col-md-12">
                <a href="javascript:void(0)" wire:click="addInput" class="btn btn-success mg-b-20">{{__('Add Schedule')}} <i class="typcn typcn-plus"></i></a>
            </div>
            @foreach($inputs as $key => $input)
                <div class="col-md-12">
                    <div class="form-group">
                        <label for="contact_{{$key}}_input" class="profile-edit">{{__('Schedule')}} # {{$key+1}}</label>
                        <div class="row">
                            <div class="col-3">
                                <div class="form-group">
                                	<select wire:model.defer="inputs.{{$key}}.day_of_week" class="form-control" name="day_of_week[]">
                                		<option value="">{{__('Select')}}</option>
                                		@foreach (WEEK_DAYES as $day_key => $day)
                                			<option value="{{$day_key}}">{{__($day)}}</option>
                                		@endforeach
                                	</select>
                                </div>
                            </div>

                            <div class="col-md-3">
								<div class="input-group">
									<div class="input-group-prepend">
										<div class="input-group-text">
											<i class="typcn typcn-time tx-24 lh--9 op-6"></i>
										</div>
									</div>
									<input placeholder="{{__('Enter Start Time')}}" wire:model.defer="inputs.{{$key}}.start_time" class="form-control timepicker" data-key="{{$key}}" data-name="start_time" type="text" name="start_time[]" id="start_time_{{$key}}_input">
								</div>
							</div>

							<div class="col-md-3">
								<div class="input-group">
									<div class="input-group-prepend">
										<div class="input-group-text">
											<i class="typcn typcn-time tx-24 lh--9 op-6"></i>
										</div>
									</div>
									<input placeholder="{{__('Enter End Time')}}" wire:model.defer="inputs.{{$key}}.end_time" class="form-control timepicker" data-key="{{$key}}" data-name="end_time" type="text" name="end_time[]" id="end_time_{{$key}}_input">
								</div>
							</div>
                            @if(count($inputs) > 1)
                                <div class="col-1">
                                    <a wire:click="removeInput({{$key}})" class="remove-from-cart modal-effect mt-2" href="javascript:void(0);"><i class="fa fa-trash"></i></a>
                                </div>
                            @endif
                        </div>
                    </div>
                </div>
            @endforeach
        </div>
        @include('adminroleauthmodule::includes.save-buttons')
    </div>
</div>

@push('js')
    <script type="text/javascript">
        Livewire.on('addItem',(data)=>{
            /*var start_time = null;
            var end_time = null;
            if (data[0].start_time)
                start_time = data[0].start_time;
            if (data[0].end_time)
                end_time = data[0].end_time;*/
            initializeTimePicker((data[0].key-1)/*, start_time, end_time*/);
        });

        function initializeTimePicker(key/*, start_time = null, end_time = null*/) {
            setTimeout(() => {
                $('#start_time_'+key+'_input').datetimepicker({
		            format: 'H:i',
		            datepicker: false,
		            step: 15,
		            autoclose: true
		        });
		        $('#end_time_'+key+'_input').datetimepicker({
		            format: 'H:i',
		            datepicker: false,
		            step: 15,
		            autoclose: true
		        });
                /*if (start_time)
                    $('#start_time_'+key+'_input').val(start_time);
                if (end_time)
                    $('#end_time_'+key+'_input').val(end_time);*/
            }, 3);
        }

        $('.timepicker').on('change', function () {
        	var key = $(this).attr('data-key');
        	var name = $(this).attr('data-name');
        	var value = $(this).val();
        	Livewire.dispatch("setTime", {key: key, name: name, value: value} )
            //@this.set('time', $(this).val(), key);
        });
    </script>
@endpush