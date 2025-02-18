<div>
    <div wire:loading class="text-center mg-b-20 mb-4 mt-2 w-100">
        <div class="spinner-border" role="status">
            <span class="sr-only">{{ __('Loading...') }}</span>
        </div>
    </div>
    <div class="row">
        <div class="w-100">
            <div class="col-md-12">
                <a href="javascript:void(0)" wire:click="addInput" class="btn btn-success mg-b-20">
                    {{ __('Add Subject') }} <i class="typcn typcn-plus"></i>
                </a>
            </div>
            @foreach($inputs as $key => $input)
                <div class="col-md-12">
                    <div class="form-group">
                        <label for="contact_{{$key}}_input" class="profile-edit">
                            {{ __('Subject') }} # {{ $key + 1 }}
                        </label>
                        <div class="row">
                            <div class="col-5">
                                <div class="form-group">
                                    <select name="subject_ids[]" class="form-control" id="subject_{{$key}}_input" wire:model.defer="inputs.{{$key}}.subject_id" required>
                                        <option value="">{{ __('Select Subject') }}</option>
                                        @foreach($this->filterSubjects($key) as $subject)
                                            <option value="{{ $subject->id }}" {{ $input['subject_id'] == $subject->id ? 'selected' : '' }}>
                                                {{ $subject->name }}
                                            </option>
                                        @endforeach
                                    </select>
                                </div>
                            </div>
                            <div class="col-5">
                                <div class="form-group">
                                    <select name="teacher_ids[]" class="form-control" id="teacher_{{$key}}_input" wire:model.defer="inputs.{{$key}}.teacher_id" required>
                                        <option value="">{{ __('Select Teacher') }}</option>
                                        @foreach($teachers as $teacher)
                                            <option value="{{ $teacher->id }}" {{ $input['teacher_id'] == $teacher->id ? 'selected' : '' }}>
                                                {{ $teacher->name }}
                                            </option>
                                        @endforeach
                                    </select>
                                </div>
                            </div>
                            @if(count($inputs) > 1)
                                <div class="col-1">
                                    <a wire:click="removeInput({{ $key }})" class="remove-from-cart modal-effect mt-2" href="javascript:void(0);">
                                        <i class="fa fa-trash"></i>
                                    </a>
                                </div>
                            @endif
                        </div>
                    </div>
                </div>
            @endforeach
        </div>
    </div>
</div>
