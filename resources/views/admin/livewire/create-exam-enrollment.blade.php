<div class="col-lg-12 col-md-12 row">
    <div class="card col-8">
        <div class="card-body">
            <div class="row m-1">
                <div class="col-md-6">
                    <label for="test_date">{{__('Date')}}</label>
                    <div class="input-group">
                        <div class="input-group-prepend">
                            <div class="input-group-text">
                                <i class="typcn typcn-calendar-outline tx-24 lh--9 op-6"></i>
                            </div>
                        </div>
                        <input class="form-control fc-datepicker" placeholder="YYYY-MM-DD" type="text" name="test_date" wire:model="test_date" data-parsley-errors-container="#test_date">
                    </div>
                    <small class="text-info">{{__('Do not choose date if you want to use current date.')}}</small>
                    <div id="test_date"></div>
                </div>

                <div class="form-group mb-3 col-6">
                    <label for="group_id">{{__('Select Group')}} <span class="tx-danger">*</span></label>
                    <select class="form-control" wire:model="group_id" wire:change="fetchSubjects($event.target.value)" name="group_id" required>
                        <option value="">{{ __('Select Group') }}</option>
                        @foreach($groups as $group)
                            <option value="{{ $group->id }}">{{ $group->name }}</option>
                        @endforeach
                    </select>
                </div>
            </div>

            <div class="row m-1">
                <div class="col-6">
                    <div class="form-group">
                        <label class="form-label">{{__('Subject')}} <span class="tx-danger">*</span></label>
                        <select class="form-control" wire:model="subject_id" name="subject_id" required>
                            <option value="">{{ __('Select Subject') }}</option>
                            @foreach($subjects as $subject)
                                <option value="{{ $subject->id }}" {{ $subject->id == $subject_id ? 'selected' : '' }}>{{ $subject->name }}</option>
                            @endforeach
                        </select>
                    </div>
                </div>

                <div class="col-6">
                    <div class="form-group">
                        <label class="form-label">{{__('Name')}} <span class="tx-danger">*</span></label>
                        <input class="form-control" wire:model="name" name="name" placeholder="{{__('Enter Exam Name')}}" required type="text">
                    </div>
                </div>
            </div>

            @include('adminroleauthmodule::includes.save-buttons')
        </div>
    </div>

    <div class="card col-4">
        <div class="card-body">
            <div class="col-12">
                <div class="form-group">
                    <label>{{__('Image')}}</label>
                    <input type="file" wire:model="image" name="image" class="dropify" data-default-file="{{ $existingImage ?? '' }}">
                </div>
            </div>
        </div>
    </div>
</div>