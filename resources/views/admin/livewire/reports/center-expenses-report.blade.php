<div>
    <div class="row mt-3 no-print">
        <div class="mb-3 col-4">
            <label for="from_date">{{ __('From Date') }}</label>
            <input type="date" wire:model="from_date" wire:change="filterExpenses" class="form-control">
        </div>

        <div class="mb-3 col-4">
            <label for="to_date">{{ __('To Date') }}</label>
            <input type="date" wire:model="to_date" wire:change="filterExpenses" class="form-control">
        </div>

        <div class="mb-3 col-4">
            <label for="expenseTypeSelect">{{ __('Select Expense Type') }}</label>
            <select wire:model="selectedExpenseType" wire:change="filterExpenses" class="form-control">
                <option value="">{{ __('All Expenses') }}</option>
                @foreach ($expenseTypes as $expenseType)
                    <option value="{{ $expenseType->id }}">{{ $expenseType->name }}</option>
                @endforeach
            </select>
        </div>
    </div>
    <div wire:loading wire:target="filterExpenses" class="text-center mg-b-20 mb-4 mt-2 w-100 no-print">
        <div class="spinner-border" role="status">
            <span class="sr-only">{{__('Loading...')}}</span>
        </div>
    </div>
        
    @if($from_date || $to_date)
        <button class="no-print btn btn-success" wire:click="generatePdf">{{__('Print')}}</button>
        <div class="mt-3">
            <h5>{{ __('Expenses') }}</h5>
            <table class="table table-bordered">
                <thead>
                    <tr>
                        <th>{{ __('Date') }}</th>
                        <th>{{ __('Expense Type') }}</th>
                        <th>{{ __('Note') }}</th>
                        <th>{{ __('Value') }}</th>
                    </tr>
                </thead>
                <tbody>
                    @forelse($expenses as $expense)
                        <tr>
                            <td>{{ $expense->finance_date }}</td>
                            <td>{{ $expense->expenses_type->name }}</td>
                            <td>{{ $expense->note }}</td>
                            <td>{{ $expense->value }}</td>
                        </tr>
                    @empty
                        <tr>
                            <td colspan="4" class="text-center">{{ __('No Expenses Found') }}</td>
                        </tr>
                    @endforelse
                    <tr>
                        <td colspan="3">{{__('Total')}}</td>
                        <td>{{number_format($expenses->sum('value'), 2)}}</td>
                    </tr>
                </tbody>
            </table>
        </div>
    @endif
</div>

@push('js')
    <script type="text/javascript">
        Livewire.on('pdfGenerated', (pdfContent) => {
            console.log(pdfContent[0])

            const pdfBlob = new Blob(pdfContent, { type: 'application/pdf' });
            const url = URL.createObjectURL(pdfBlob);
            window.open(url, '_blank');
        });
    </script>
@endpush
