<div>
    <div class="row mt-3">
        <div class="mb-3 col-6">
            <label for="expenseTypeSelect">{{ __('Select Expense Type') }}</label>
            <select wire:model="selectedExpenseType" wire:change="filterExpenses" class="form-control">
                <option value="">{{ __('All Expenses') }}</option>
                @foreach ($expenseTypes as $expenseType)
                    <option value="{{ $expenseType->id }}">{{ $expenseType->name }}</option>
                @endforeach
            </select>
        </div>

        <div class="mb-3 col-3">
            <label for="from_date">{{ __('From Date') }}</label>
            <input type="date" wire:model="from_date" wire:change="filterExpenses" class="form-control">
        </div>

        <div class="mb-3 col-3">
            <label for="to_date">{{ __('To Date') }}</label>
            <input type="date" wire:model="to_date" wire:change="filterExpenses" class="form-control">
        </div>
    </div>
    
    @if($from_date || $to_date)
        <div class="mt-3">
            <h5>{{ __('Expenses') }}</h5>
            <table class="table table-bordered">
                <thead>
                    <tr>
                        <th>{{ __('Date') }}</th>
                        <th>{{ __('Expense Type') }}</th>
                        <th>{{ __('Value') }}</th>
                    </tr>
                </thead>
                <tbody>
                    @forelse($expenses as $expense)
                        <tr>
                            <td>{{ $expense->finance_date }}</td>
                            <td>{{ $expense->expenses_type->name }}</td>
                            <td>{{ $expense->value }}</td>
                        </tr>
                    @empty
                        <tr>
                            <td colspan="4" class="text-center">{{ __('No Expenses Found') }}</td>
                        </tr>
                    @endforelse
                </tbody>
            </table>
        </div>
    @endif
</div>
