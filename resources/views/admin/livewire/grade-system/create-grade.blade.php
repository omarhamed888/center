<div>
	<form method="POST" id="my-form-id" action="{{route(auth()->getDefaultDriver().'.grades.store')}}" enctype="multipart/form-data" autocomplete="nop" data-parsley-validate x-data x-init="
            $nextTick(() => initializeParsley());
        ">
        @csrf
        <div class="modal-body row m-2">
            <div class="col-12">
                <div class="form-group">
                    <label>{{__('Subject')}}</label>
                    <select class="form-control" name="subject_id" required>
                        <option value="">{{__('Select')}}</option>
                        @foreach ($subjects as $subject)
                            <option value="{{$subject->id}}">{{$subject->name}}</option>
                        @endforeach
                    </select>
                </div>
            </div>
            <div class="col-6">
                <div class="form-group">
                    <label class="form-label">{{__('Final Grade')}}</label>
                    <input class="form-control" name="final_grade" placeholder="{{__('Enter Final Grade')}}" required type="number" value="">
                </div>
            </div>
            <div class="col-6">
                <div class="form-group">
                    <label class="form-label">{{__('Grading Type')}}</label>
                    <div class="col-lg-3">
                        <label class="rdiobox"><input name="grading_type" value="percentage" type="radio"> <span>{{__('Percentage')}}</span></label>
                    </div>
                    <div class="col-lg-3">
                        <label class="rdiobox"><input name="grading_type" value="absolute" type="radio"> <span>{{__('Absolute')}}</span></label>
                    </div>
                </div>
            </div>
            
            @include('adminroleauthmodule::includes.save-buttons')
        </div>
    </form>
</div>

@push('js')
    <script type="text/javascript">
        function initializeParsley() {
            const form = document.getElementById('my-form-id');
            if (form) {
                $(form).parsley().reset();
                $(form).parsley();
            }
        }
    </script>
@endpush