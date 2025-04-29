<div>
    <div wire:loading class="text-center mg-b-20 mb-4 mt-2 w-100">
        <div class="spinner-border" role="status">
            <span class="sr-only">{{__('Loading...')}}</span>
        </div>
    </div>
    <div class="col-lg-12 col-md-12 row">
        <div class="card col-8">
            <div class="card-body">
                <div class="row m-1">
                    <div class="col-md-6">
                        <label for="test_date">{{__('Date')}}</label>
                        <div class="input-group">
                            <input class="form-control" type="date" name="test_date" wire:model="test_date" data-parsley-errors-container="#test_date">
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
                                    <option value="{{ $subject->id }}" {{ $subject->id == $subject_id ? 'selected' : '' }}>
                                        {{ $subject->name }}
                                    </option>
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
            </div>
        </div>

        <div class="card col-4">
            <div class="card-body">
                <div class="col-12">
                    <div class="form-group">
                        <label>{{__('Image')}}</label>
                        <input type="file" name="image" class="dropify" data-default-file="{{ $existingImage }}" data-show-remove="false">
                    </div>
                </div>
            </div>
        </div>

        <div class="card col-12 mt-3">
            <div class="card-body">
                <div class="row m-2">
                    <div class="col-3">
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
                                    <label class="rdiobox"><input required wire:model="grading_type" {{$grading_type=='percentage'?'checked':''}} name="grading_type" value="percentage" type="radio"> <span>{{__('percentage')}}</span></label>
                                </div>
                                <div class="col-lg-6">
                                    <label class="rdiobox"><input required wire:model="grading_type" {{$grading_type=='absolute'?'checked':''}} name="grading_type" value="absolute" type="radio"> <span>{{__('absolute')}}</span></label>
                                </div>
                            </div>
                        </div>
                    </div>

                    <div class="w-100">
                        <div class="col-md-12">
                            <a href="javascript:void(0)" wire:click="addInput" class="btn btn-success mg-b-20">{{__('Add Grade')}} <i class="typcn typcn-plus"></i></a>
                        </div>
                        @foreach($inputs as $key => $input)
                            <div class="col-md-12">
                                <div class="form-group">
                                    <label for="contact_{{$key}}_input" class="profile-edit">{{__('Grade')}} # {{$key+1}}</label>
                                    <div class="row">
                                        <div class="col-3">
                                            <div class="form-group">
                                                <select name="grade_ids[]" class="form-control" id="grade_{{$key}}_input" wire:model.defer="inputs.{{$key}}.grade_id" required>
                                                    <option value="">{{ __('Select') }}</option>
                                                    @foreach ($grades as $grade)
                                                        @if (!in_array($grade->id, $selectedGrades) || $grade->id == $input['grade_id'])
                                                            <option value="{{ $grade->id }}" {{ $input['grade_id'] == $grade->id ? 'selected' : '' }}>
                                                                {{ $grade->name }}
                                                            </option>
                                                        @endif
                                                    @endforeach
                                                </select>
                                            </div>
                                        </div>
                                        <div class="col-3">
                                            <input placeholder="{{__('Enter Grade Min Value')}}" wire:model.defer="inputs.{{$key}}.min_value" type="number" step="0.5" class="form-control" name="min_value[]" id="min_value_{{$key}}_input" required>
                                        </div>
                                        <div class="col-3">
                                            <input placeholder="{{__('Enter Grade Max Value')}}" wire:model.defer="inputs.{{$key}}.max_value" type="number" step="0.5" class="form-control" name="max_value[]" id="max_value_{{$key}}_input" required>
                                        </div>
                                        @if(count($inputs) > 1)
                                            <div class="col-1">
                                                <a wire:click="removeInput({{$key}})" class="remove-from-cart modal-effect mt-2" href="javascript:void(0);"><i class="fa fa-trash"></i></a>
                                            </div>
                                        @endif
                                        <input type="hidden" wire:model.defer="inputs.{{$key}}.color" value="{{ $input['color'] ?? '#008000' }}">
                                    </div>
                                </div>
                            </div>
                        @endforeach
                    </div>
                    @include('adminroleauthmodule::includes.save-buttons')
                </div>
            </div>
        </div>
    </div>
</div>

@push('js')
    <script>
        Livewire.on('iniDropify',()=>{
            setTimeout(() => {
                $('.dropify').dropify();
            }, 3);
        });
    </script>
@endpush