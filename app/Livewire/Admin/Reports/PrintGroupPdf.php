<?php

namespace App\Livewire\Admin\Reports;

use Livewire\Component;
use Livewire\Attributes\On;
use Illuminate\Contracts\View\View;
use Mpdf\Mpdf;
use Illuminate\Support\Collection;

class PrintGroupPdf extends Component
{
    public $title, $view, $data = [];

    public function mount($title, $view)
    {
        $this->title = $title;
        $this->view = $view;
    }

    #[On('updatePrintData')]
    public function updatePrintData($data)
    {
        $this->data = is_array($data) ? $data : $data->toArray();
    }

    public function generatePdf()
    {
        $records = collect($this->data);
        
        $groupedData = $records->groupBy(function ($record) {
            return data_get($record, 'group_name') ?: __('Unknown Group');
        });

        $mpdf = new Mpdf([
            'mode' => 'utf-8',
            'format' => 'A4',
            'default_font' => 'dejavusans'
        ]);

        foreach ($groupedData as $groupName => $records) {
            $html = view($this->view, [
                'data' => $records,
                'title' => $this->title,
                'username' => auth()->user()->name,
                'currentGroup' => $groupName 
            ])->render();

            $mpdf->WriteHTML($html);

            if ($groupName !== $groupedData->keys()->last()) {
                $mpdf->AddPage();
            }
        }

        $pdfContent = $mpdf->Output('', 'S');
        $pdfBase64 = base64_encode($pdfContent);
        $fileName = $this->title . '.pdf';
        $this->dispatch('showPdf', ['pdfData' => $pdfBase64, 'fileName' => $fileName]);
    }

    public function render(): View
    {
        return view('admin.livewire.reports.print-group-pdf');
    }
}
