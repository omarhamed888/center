<div x-data x-init="$nextTick(() => initSelect2Drop());">
    <div wire:loading wire:target="getGroupData" class="text-center mg-b-20 mb-4 mt-2 w-100">
        <div class="spinner-border" role="status">
            <span class="sr-only">{{__('Loading...')}}</span>
        </div>
    </div>
    <div class="row row-sm mr-1 mg-b-20">
        <div class="col-lg-4">
            <div class="form-group">
                <label class="form-label">{{__('Study Class')}}</label>
                <select class="form-control" wire:model="selectedClass" wire:change="getGroupData" name="study_class" required>
                    <option value="">{{__('Select')}}</option>
                    @foreach ($study_classes as $class)
                        <option value="{{$class->id}}">{{$class->name}}</option>
                    @endforeach
                </select>
            </div>
        </div>

		<div class="col-lg-4">
            <div class="form-group">
                <label class="form-label">{{__('Groups')}}</label>
                <select class="form-control" wire:model="group_id" wire:change="getGroupData" name="group_id">
                    <option value="">{{__('Select')}}</option>
                    @foreach ($filteredGroups as $group)
                        <option value="{{$group->id}}">{{$group->name}}</option>
                    @endforeach
                </select>
            </div>
        </div>

        <div class="col-lg-4 mg-t-20 mg-lg-t-0">
            <div class="form-group w-100" wire:ignore>
                <label class="form-label">{{__('Students')}}</label>
                <select class="form-control select2 js-example-basic-single" wire:model="student_id" required>
                    <option value="">{{__('Select')}}</option>
                    @foreach ($students as $student)
                        <option value="{{$student->id}}">{{$student->name}} ({{$student->code}})</option>
                    @endforeach
                </select>
            </div>
        </div>
    </div>

    <livewire:admin.group-details :group_id='$group_id' />

    @if ($student_id)
    <div class="col-12 mt-5">
        <div class="col-lg-4 p-0">
            <div class="form-group">
                <label class="form-label">{{__('Paid Amount')}}</label>
                <input 
                    class="form-control" 
                    type="number" 
                    min="0" 
                    max="{{$maxTotal}}" 
                    step="0.5" 
                    wire:model="total" 
                    wire:keyup.debounce.300ms="setPaidMonths" >
                <small class="text-info">{{__('Max total paid should not be larger than ').$maxTotal}}</small>
            </div>
        </div>
    </div>
    
    @if ($total > 0 || ($total > 0 || array_search(3, $status)))
        <button class="no-print btn btn-primary" type="button" wire:click="generatePdf">
            <i class="fas fa-print ml-2"></i>{{__('Print PDF')}}
        </button>
        <div class="col-lg-12 table-responsive mt-3">
            <table class="table table-bordered mg-b-0 text-md-nowrap">
                <thead>
                    <tr>
                        <th>{{__('Billing Month')}}</th>
                        <th>{{__('Payment Date')}}</th>
                        <th>{{__('Amount')}}</th>
                        <th width="15%">{{__('Paid')}}</th>
                        <th width="15%">{{__('Remain')}}</th>
                        <th width="15%">{{__('Discounted')}}</th>
                        <th>{{__('Status')}}</th>
                    </tr>
                </thead>
                <tbody>
                    @foreach ($results as $result)
                        <tr>
                            <td>{{ $result['month_name'] }}</td>
                            <td>{{ $payment_date[$result['month']] }}</td>
                            <td>{{ $payment_student[$result['month']] }}</td>
                            <td>
                                <input 
                                    wire:model="paid.{{ $result['month'] }}" 
                                    class="form-control" 
                                    type="number" 
                                    step="0.5" 
                                    min="0"
                                    max="{{ $selectedGroup['payment_student'] }}" 
                                    name="paid[{{ $result['month'] }}]"  
                                    wire:keyup.debounce.300ms="changeStudentPaidPayment('{{ $result['month'] }}')"
                                    required >
                            </td>
                            <td>
                                <input 
                                    wire:model="remain.{{ $result['month'] }}" 
                                    class="form-control" 
                                    type="number" 
                                    step="0.5" 
                                    min="0"
                                    max="{{ $selectedGroup['payment_student'] }}"
                                    name="remain[{{ $result['month'] }}]" 
                                    wire:keyup.debounce.300ms="changeStudentRemainPayment('{{ $result['month'] }}')"
                                    required >
                            </td>
                            <td>
                                <input 
                                    wire:model="discounted.{{ $result['month'] }}" 
                                    class="form-control" 
                                    type="number" 
                                    step="0.5" 
                                    min="0"
                                    max="{{ $selectedGroup['payment_student'] }}"
                                    name="discounted[{{ $result['month'] }}]" 
                                    wire:keyup.debounce.300ms="changeStudentDiscountedPayment('{{ $result['month'] }}')"
                                    required >
                            </td>
                            <td>
                                <select 
                                    wire:model="status.{{ $result['month'] }}" 
                                    wire:change="changeStudentStatus('{{ $result['month'] }}')"
                                    class="form-control" 
                                    name="payment_status_id[{{ $result['month'] }}]" 
                                    required >
                                    @foreach ($statuses as $status)
                                        <option value="{{ $status->id }}" {{ $status->id == $status[$result['month']] ? 'selected' : '' }}>
                                            {{ $status->name }}
                                        </option>
                                    @endforeach
                                </select>
                            </td>
                        </tr>
                    @endforeach
                </tbody>
            </table>
        </div>
        <div class="mt-5">
            <input type="hidden" name="academic_year_id" value="{{$selectedGroup['academic_year_id']}}">
            <input type="hidden" name="group_id" value="{{$selectedGroup['id']}}">
            <input type="hidden" name="amount" value="{{$selectedGroup['payment_student']}}">
            <input type="hidden" name="student_id" value="{{$student_id}}">
            @include('adminroleauthmodule::includes.save-buttons')
        </div>
    @endif
@endif
</div>

@push('js')
    <script type="text/javascript">
        Livewire.on('alert',(data)=>{
            var data = data[0];
            toastr[data.type](data.message);
        });
    </script>

    <script type="text/javascript">
        Livewire.on('showPdf', (data) => {
            const { pdfData, fileName } = data[0];
            const linkSource = `data:application/pdf;base64,${pdfData}`;
            const downloadLink = document.createElement('a');
            downloadLink.href = linkSource;
            downloadLink.download = fileName;
            downloadLink.click();
        });
    </script>

    <script type="text/javascript">
        function initSelect2Drop() {
            $('.js-example-basic-single').select2({
                language: "{{ app()->getLocale() }}",
                dir: "{{ session()->get('rtl', 1)?'rtl':'ltr' }}"
            });
        }

        $('.js-example-basic-single').on('change', function (e) {
            @this.set('student_id', e.target.value);
            Livewire.dispatch('getStudentPyments');
        });

        Livewire.on('updateSelect2Options', (data) => {
            const { students, student_id } = data[0];
            const $select = $('.js-example-basic-single');
            $select.empty(); 
            $select.append('<option value="" selected>{{__("Select")}}</option>');
            students.forEach((option) => {
                const newOption = new Option(option.name+' ('+option.code+')', option.id, false, false);
                $select.append(newOption).trigger('change');
            });
            $select.select2('destroy');
            $select.select2();
        });
    </script>
@endpush