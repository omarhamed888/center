<div>
    <div wire:loading wire:target="addInput" class="text-center mg-b-20 mb-4 mt-2 w-100">
        <div class="spinner-border" role="status">
            <span class="sr-only">{{__('Loading...')}}</span>
        </div>
    </div>
    <div class="modal-body row m-2">
        <div class="col-4">
            <div class="form-group">
                <label class="form-label">{{__('Groups')}}</label>
                <select class="form-control" wire:model="group_id" wire:change="getGroupData" name="group_id" required>
                    <option value="">{{__('Select')}}</option>
                    @foreach ($groups as $groupData)
                        <option value="{{$groupData->id}}">{{$groupData->name}}</option>
                    @endforeach
                </select>
            </div>
        </div>
        <div class="col-4">
            <div class="form-group">
                <label class="form-label">{{__('Subject')}}</label>
                <select class="form-control" wire:model="subject_id" name="subject_id" required>
                    <option value="">{{__('Select')}}</option>
                    @if ($group)
                        @foreach ($subjects as $subject)
                            <option value="{{$subject->id}}">{{$subject->name}} ({{$subject->teacher->name}})</option>
                        @endforeach
                    @endif
                </select>
            </div>
        </div>

        @if ($group)
            <div class="col-12 table-responsive">
                <table class="table table-bordered mg-b-0 text-md-nowrap">
                    
                    <tr>
                        <th width="15%">{{__('Study Class')}}</th><td>{{$group->study_class->name}}</td>
                        <th width="15%">{{__('Classroom')}}</th><td>{{$group->classroom->name}}</td>
                    </tr>
                </table>
            </div>
        @endif

        <div class="w-100 mt-3">
            <div class="col-md-12">
                <a href="javascript:void(0);" wire:click="addInput" class="btn btn-success mg-b-20">{{__('Add Schedule')}} <i class="typcn typcn-plus"></i></a>
            </div>
            @foreach($inputs as $key => $input)
                <input type="hidden" name="time_slots[{{$key}}][schedule_id]" wire:model.defer="inputs.{{$key}}.schedule_id" value="{{$input['schedule_id']}}">
                <div class="col-md-12">
                    <div class="form-group">
                        <label for="contact_{{$key}}_input" class="profile-edit">{{__('Schedule')}} # {{$key+1}}</label>
                        <div class="row">
                            <div class="col-3">
                                <div class="form-group">
                                	<select wire:model.defer="inputs.{{$key}}.day_of_week" class="form-control" name="time_slots[{{$key}}][day_of_week]" required>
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
									<input required placeholder="{{__('Enter Start Time')}}" wire:model.defer="inputs.{{$key}}.start_time" class="form-control timepicker" data-key="{{$key}}" data-name="start_time" type="text" name="time_slots[{{$key}}][start_time]" id="start_time_{{$key}}_input">
								</div>
							</div>

							<div class="col-md-3">
								<div class="input-group">
									<div class="input-group-prepend">
										<div class="input-group-text">
											<i class="typcn typcn-time tx-24 lh--9 op-6"></i>
										</div>
									</div>
									<input required placeholder="{{__('Enter End Time')}}" wire:model.defer="inputs.{{$key}}.end_time" class="form-control timepicker" data-key="{{$key}}" data-name="end_time" type="text" name="time_slots[{{$key}}][end_time]" id="end_time_{{$key}}_input">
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
            initializeTimePicker((data[0].key-1));
        });

        function initializeTimePicker(key) {
            setTimeout(() => {
                $('.timepicker').datetimepicker({
		            format: 'H:i',
		            datepicker: false,
		            step: 15,
		            autoclose: true
		        });

                $('.timepicker').on('change', function () {
                    var inputKey = $(this).attr('data-key');
                    var name = $(this).attr('data-name');
                    var value = $(this).val();
                    Livewire.dispatch("setTime", {key: inputKey, name: name, value: value} )
                });
            }, 3);
        }

        
    </script>
@endpush