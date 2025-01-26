<div class="modal" id="modal-add">
	<div class="modal-dialog" role="document">
		<div class="modal-content modal-content-demo">
			<div class="modal-header">
				<h6 class="modal-title">{{__('Add Subject')}}</h6><button aria-label="Close" class="close" data-dismiss="modal" type="button"><span aria-hidden="true">&times;</span></button>
			</div>
			<form method="POST" action="{{route(auth()->getDefaultDriver().'.subjects.store')}}" enctype="multipart/form-data" autocomplete="nop" data-parsley-validate>
				@csrf
				<div class="modal-body">
                    <div class="row m-2">
                        <div class="col-md-6">
                            <div class="form-group">
                                <label for="name">{{__('Name')}} <small class="text-info"> ({{getDefaultLanguageCode()}})</small></label>
                                <input type="text" name="name" id="name" class="form-control" required>
                            </div>
                        </div>
                        <div class="col-md-6">
                            <div class="form-group">
                                <label for="name">{{__('Department')}} </label>
                                <select class="form-control" name="department_id">
                                	<option value="">{{__('Select')}}</option>
                                	@foreach ($departments as $department)
                                		<option value="{{$department->id}}">{{$department->name}}</option>
                                	@endforeach
                                </select>
                            </div>
                        </div>
						
						<div class="col-md-6">
							<div class="form-group">
								<label for="teacher_id">{{ __('Teacher') }}</label>
								<select class="form-control" name="teacher_id" required>
									<option value="">{{ __('Select') }}</option>
									@foreach ($teachers as $teacher)
										<option value="{{ $teacher->id }}">{{ $teacher->name }}</option>
									@endforeach
								</select>
							</div>
						</div>
						<div class="col-md-6">
							<div class="form-group">
								<label class="form-label">{{ __('Payment Teacher') }} <span class="tx-danger">*</span></label>
								<input class="form-control" name="payment_teacher" placeholder="{{ __('Enter Payment Teacher') }}" step=".5" required type="number" value="{{ old('payment_teacher') }}">
							</div>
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
