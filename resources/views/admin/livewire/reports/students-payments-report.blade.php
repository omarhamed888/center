<div data-parsley-validate x-data x-init="$nextTick(() => initializeDatePicker());">
    <div class="row m-2">
        <div class="col-md-4">
            <label>{{ __('Academic Years') }}</label>
            <select class="form-control" wire:model="selectedAcademicYearId" wire:change="selectAcademicYear($event.target.value)">
                <option value="" selected>{{ __('Select Academic Year') }}</option>
                @foreach($academicYears as $academicYear)
                    <option value="{{ $academicYear->id }}">{{ $academicYear->name }}</option>
                @endforeach
            </select>
        </div>

        <div class="col-md-4">
            <label>{{ __('Groups') }}</label>
            <select class="form-control" wire:model="selectedGroupId" wire:change="selectGroup($event.target.value)">
                <option value="" selected>{{ __('Select Group') }}</option>
                @foreach($filteredGroups as $group)
                    <option value="{{ $group->id }}">{{ $group->name }}</option>
                @endforeach
            </select>
        </div>

        <div class="col-md-4">
            <label for="name">{{__('Status')}} </label>
            <select class="form-control" wire:model='payment_status_id' wire:change="$refresh">
                <option value="all">{{__('All')}}</option>
                @foreach ($statuses as $status)
                    <option value="{{$status->id}}">{{$status->name}}</option>
                @endforeach
            </select>
        </div>
    </div>

    <div class="row m-2">
        <div class="col-md-4">
            <label for="name">{{__('Start Date')}}</label>
            <div class="input-group">
                <div class="input-group-prepend">
                    <div class="input-group-text">
                        <i class="typcn typcn-calendar-outline tx-24 lh--9 op-6"></i>
                    </div>
                </div>
                <input class="form-control fc-datepicker" placeholder="YYYY-MM-DD" type="text" wire:model.live="start_date" id="start_date">
            </div>
        </div>
        <div class="col-md-4">
            <label for="name">{{__('End Date')}}</label>
            <div class="input-group">
                <div class="input-group-prepend">
                    <div class="input-group-text">
                        <i class="typcn typcn-calendar-outline tx-24 lh--9 op-6"></i>
                    </div>
                </div>
                <input class="form-control fc-datepicker" placeholder="YYYY-MM-DD" type="text" wire:model.live="end_date" id="end_date">
            </div>
        </div>

        <div class="col-md-4">
            <label for="name">{{__('Search...')}} </label>
            <input 
                type="text"
                class="form-control"
                placeholder="{{__('Search by name or code ...')}}"
                wire:model="name"
                wire:keyup.debounce.500ms="$refresh"
            />
        </div>
    </div>

    <div class="col-md-12 mt-5">
        <div wire:loading wire:target="selectAcademicYear, selectGroup, getRecords, filterExpenses" class="text-center mg-b-20 mb-4 mt-2 w-100 no-print">
            <div class="spinner-border" role="status">
                <span class="sr-only">{{__('Loading...')}}</span>
            </div>
        </div>

        @if($records && $records->isNotEmpty())
            @if(($this->selectedAcademicYearId && $this->selectedGroupId) || ($this->selectedAcademicYearId && $this->start_date && $this->end_date ))
                <button class="no-print btn btn-primary mb-4" wire:click="generatePdf">
                    <i class="fas fa-print ml-2"></i>{{__('Print PDF')}}
                </button>
            @endif
            <div class="mt-3">
                <table class="table table-bordered">
                    <thead>
                        <tr>
                            <th>{{ __('Billing Month') }}</th>
                            <th>{{ __('Payment Date') }}</th>
                            <th>{{ __('Student Name') }}</th>
                            <th>{{ __('Status') }}</th>
                            <th>{{ __('Amount') }}</th>
                            <th>{{ __('Discounted') }}</th>
                            <th>{{ __('Paid') }}</th>
                            <th>{{ __('Remain') }}</th>
                        </tr>
                    </thead>
                    <tbody>
                        @foreach($records as $record)
                            <tr>
                                <td>{{ __($record->billing_month_name) }}</td>
                                <td>{{ $record->payment_date?->format('Y-m-d') ?? __('N/A') }}</td>
                                <td>{{ $record->student?->name ?? __('N/A') }}</td>
                                <td><span class="badge" style="background-color: {{ $record->payment_status?->color ?? '#6c757d' }}">{{ $record->payment_status?->name ?? __('N/A') }}</span></td>
                                <td>{{ number_format($record->amount, 2) }}</td>
                                <td>{{ number_format($record->discounted, 2) }}</td>
                                <td>{{ number_format($record->paid, 2) }}</td>
                                <td>{{ number_format($record->remain, 2) }}</td>
                            </tr>
                        @endforeach
                        <tr>
                            <td colspan="4">{{__('Total')}}</td>
                            <td>{{number_format($records->sum('amount'), 2)}}</td>
                            <td>{{number_format($records->sum('discounted'), 2)}}</td>
                            <td>{{number_format($records->sum('paid'), 2)}}</td>
                            <td>{{number_format($records->sum('remain'), 2)}}</td>
                        </tr>
                    </tbody>
                </table>
                
                <div class="mt-3">
                    {{ $records->links() }}
                </div>
            </div>
        @else
            <div class="alert alert-info text-center"><h5><i class="fa fa-info-circle"></i> {{__('No records to show.')}}</h5></div>
        @endif
    </div>
</div>

@push('js')
    <script type="text/javascript">
        Livewire.on('alert',(data)=>{
            var data = data[0];
            toastr[data.type](data.message);
        });

        function initializeDatePicker() {
            $('.fc-datepicker').datepicker({
                showOtherMonths: true,
                selectOtherMonths: true,
                dateFormat: "yy-mm-dd",
                autoclose: true
            }).on('change', function(e) {
                var selectedDate = this.value; 
                var attribute = $(this).attr('id'); 
                Livewire.dispatch('setDate', {date: selectedDate, attribute: attribute});
            });
        }
    </script>
@endpush
