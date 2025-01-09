<?php

namespace App\Livewire\Admin\Reports;

use App\Models\Finance;
use App\Models\ExpensesType;
use Livewire\Component;
use App\Services\PdfService;

class CenterExpensesReport extends Component
{
    public $expenseTypes = [];
    public $selectedExpenseType = null;
    public $expenses = [];
    public $from_date = null;
    public $to_date = null;

    public function mount()
    {
        $this->expenseTypes = ExpensesType::where('active', 1)->withTranslation()->get();
        $this->expenses = Finance::with('expenses_type')->orderBy('finance_date', 'asc')->get();
    }

    public function filterExpenses()
    {

        if ($this->from_date && $this->to_date && $this->to_date < $this->from_date) {
            toastr()->error(__('The "To Date" must be a day after the "From Date".'));
        }

        $query = Finance::with('expenses_type')->orderBy('finance_date', 'asc');

        if ($this->selectedExpenseType) {
            $query->where('expenses_type_id', $this->selectedExpenseType);
        }

        if ($this->from_date) {
            $query->where('finance_date', '>=', $this->from_date);
        }

        if ($this->to_date) {
            $query->where('finance_date', '<=', $this->to_date);
        }

        $this->expenses = $query->get();
    }

    public function generatePdf()
    {
        $pdfService = new PdfService();
        return $url = $pdfService->generatePdf($this->expenses, __('Expences Report'), 'center-expenses', 'expenses');
        $this->dispatch('pdfGenerated', $url);
    }

    public function render()
    {
        return view('admin.livewire.reports.center-expenses-report');
    }
}
