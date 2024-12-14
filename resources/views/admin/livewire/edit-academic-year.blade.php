<div>
	<div wire:loading class="text-center mg-b-20 mb-4 mt-2 w-100">
        <div class="spinner-border" role="status">
            <span class="sr-only">{{__('Loading...')}}</span>
        </div>
    </div>
    @if ($modalData)
        <form wire:loading.remove action="{{route(auth()->getDefaultDriver().'.academic-years.update', $modalData->id)}}" method="POST" enctype="multipart/form-data" class="advanced-form myForm" id="my-form-id" data-parsley-validate x-data x-init="
            $nextTick(() => initializeParsley());
            $nextTick(() => initializeDatePicker());
        ">
            @csrf
            @method('PUT')
            <div class="modal-body">
                <div class="row m-2">
                    <div class="col-12">
                        <div class="form-group">
                            <label>{{__('Name')}} <small class="text-info"> ({{$languageCode}})</small> </label>
                            <input type="text" name="name" wire:model="name" class="form-control" value="" required>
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
                            <input class="form-control fc-datepicker" placeholder="YYYY-MM-DD" type="text" required data-parsley-errors-container="#edit_start_date" name="start_date" wire:model="start_date">
                        </div>
                        <div id="edit_start_date"></div>
                    </div>
                    <div class="col-md-6">
                        <label for="name">{{__('End Date')}} </label>
                        <div class="input-group">
                            <div class="input-group-prepend">
                                <div class="input-group-text">
                                    <i class="typcn typcn-calendar-outline tx-24 lh--9 op-6"></i>
                                </div>
                            </div>
                            <input class="form-control fc-datepicker" placeholder="YYYY-MM-DD" type="text" required data-parsley-errors-container="#edit_end_date" name="end_date" wire:model="end_date">
                        </div>
                        <div id="edit_end_date"></div>
                    </div>
                </div>
            </div>
            <div class="modal-footer">
                <input type="hidden" name="locale" value="{{$languageCode}}">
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
        });
    </script>

    <script type="text/javascript">
        function initializeParsley() {
            const form = document.getElementById('my-form-id');
            if (form) {
                $(form).parsley().reset();
                $(form).parsley();
            }
        }
    </script>

    <script type="text/javascript">
        function initializeDatePicker() {
            $('.fc-datepicker').datepicker({
                showOtherMonths: true,
                selectOtherMonths: true,
                dateFormat: "yy-mm-dd",
                autoclose: true
            });
        }
    </script>
@endpush
