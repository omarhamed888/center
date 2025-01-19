<?php

namespace App\Livewire\Admin\Reports;

use Livewire\Component;
use Livewire\Attributes\On;
use Illuminate\Contracts\View\View;
use Mpdf\Mpdf;

class PrintPdf extends Component
{
    public $title, $view, $data;

    public function mount($title, $view)
    {
        $this->title = $title;
        $this->view = $view;
    }

    #[On('updatePrintData')]
    public function updatePrintData($data)
    {
        $this->resetComponentData();
        $this->data = $data;
    }

    public function generatePdf()
    {
        $html = view($this->view, [
            'data' => $this->data,
            'title' => $this->title,
            'username' => auth()->user()->name,
        ])->render();
        $mpdf = new Mpdf([
            'mode' => 'utf-8',
            'format' => 'A4',
            'default_font' => 'dejavusans'
        ]);
        $mpdf->WriteHTML($html);
        $pdfContent = $mpdf->Output('', 'S');
        $pdfBase64 = base64_encode($pdfContent);
        $fileName = $this->title.'.pdf';
        $this->dispatch('showPdf', ['pdfData' => $pdfBase64, 'fileName' => $fileName]);
    }

    public function resetComponentData()
    {
        $this->reset(['data']);
    }

    public function render(): View
    {
        return view('admin.livewire.reports.print-pdf');
    }
}
