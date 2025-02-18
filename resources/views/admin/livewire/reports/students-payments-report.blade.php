<div data-parsley-validate x-data x-init="$nextTick(() => initializeDatePicker());">
    <div class="row m-2">
        <div class="col-md-3">
            <label for="name">{{__('Start Date')}}</label>
            <div class="input-group">
                <div class="input-group-prepend">
                    <div class="input-group-text">
                        <i class="typcn typcn-calendar-outline tx-24 lh--9 op-6"></i>
                    </div>
                </div>
                <input class="form-control fc-datepicker" placeholder="YYYY-MM-DD" type="text" wire:model="start_date" id="start_date">
            </div>
        </div>
        <div class="col-md-3">
            <label for="name">{{__('End Date')}} </label>
            <div class="input-group">
                <div class="input-group-prepend">
                    <div class="input-group-text">
                        <i class="typcn typcn-calendar-outline tx-24 lh--9 op-6"></i>
                    </div>
                </div>
                <input class="form-control fc-datepicker" placeholder="YYYY-MM-DD" type="text" wire:model="end_date" id="end_date">
            </div>
        </div>
        <div class="col-md-3">
            <label for="name">{{__('Status')}} </label>
            <select class="form-control" wire:model='payment_status_id' wire:change="getRecords">
                <option value="all">{{__('All')}}</option>
                @foreach ($statuses as $status)
                    <option value="{{$status->id}}">{{$status->name}}</option>
                @endforeach
            </select>
        </div>
        <div class="col-md-9 mt-4">
            <input
                type="text"
                class="form-control"
                placeholder="{{__('Search by name or code ...')}}"
                wire:model="name"
                wire:keyup="getRecords"
            />
        </div>
    </div>

    <div class="col-md-12 mt-5">
        <div wire:loading wire:target="filterExpenses" class="text-center mg-b-20 mb-4 mt-2 w-100 no-print">
            <div class="spinner-border" role="status">
                <span class="sr-only">{{__('Loading...')}}</span>
            </div>
        </div>

        @if($records && $records->isNotEmpty())
            @livewire('admin.reports.print-pdf', ['title' => __('Student Payment Report'), 'view' => 'admin.pages.reports.print.students-payments', 'data' => $records->toArray()])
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
                                <td>{{ $record->payment_date->format('Y-m-d') }}</td>
                                <td>{{ $record->student->name }}</td>
                                <td><span class="badge" style="background-color: {{$record->payment_status->color}}">{{ $record->payment_status->name }}</span></td>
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
    </script>

	<script type="text/javascript">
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