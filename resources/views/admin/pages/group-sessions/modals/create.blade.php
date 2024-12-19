<div class="modal" id="modal-add">
	<div class="modal-dialog" role="document">
		<div class="modal-content modal-content-demo">
			<div class="modal-header">
				<h6 class="modal-title">{{__('Add Group Session')}}</h6><button aria-label="Close" class="close" data-dismiss="modal" type="button"><span aria-hidden="true">&times;</span></button>
			</div>
			<form method="POST" action="{{route(auth()->getDefaultDriver().'.group-sessions.store')}}" enctype="multipart/form-data" autocomplete="nop" data-parsley-validate>
				@csrf
				<div class="modal-body">
                    <div class="row m-2">
                        <div class="col-md-12">
                            <div class="form-group">
                                <label for="group_id">{{__('Group')}}</label>
                                <select class="form-control" name="group_id" required>
                                	<option value="">{{__('Select')}}</option>
                                	@foreach ($groups as $group)
                                		<option value="{{$group->id}}">{{$group->name}}</option>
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
			</form>
		</div>
	</div>
</div>
