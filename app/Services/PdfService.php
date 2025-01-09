<?php

namespace App\Services;

// use TCPDF;
use Elibyy\TCPDF\Facades\TCPDF;

class PdfService
{
    public function generatePdf($data, $title, $viewName, $fileName)
    {
        $view = \View::make('admin.pages.reports.print.'.$viewName, compact('data', 'title'));
        $html = $view->render();

        $pdf = new TCPDF;
        
        $pdf::SetTitle('Hello World');
        $pdf::AddPage();
        $pdf::writeHTML($html, true, false, true, false, '');

        $filename = $fileName.'.pdf';
        $pdf::Output(public_path($filename), 'F');
        return response()->download(public_path($filename));

        /*$pdf = new TCPDF(PDF_PAGE_ORIENTATION, PDF_UNIT, PDF_PAGE_FORMAT, true, 'UTF-8', false);
        $pdf->SetCreator(PDF_CREATOR);
        $pdf->SetAuthor($settings['site_name']->value??config('app.name'));
        $pdf->SetTitle($title);
        $pdf->SetSubject($fileName);

        $pdf->AddPage();
        $html = view('admin.pages.reports.print.'.$viewName, compact('data', 'title'))->render();
        $pdf->writeHTML($html, true, false, true, false, '');

        /*return response($pdf->Output('document.pdf', 'I'))
            ->header('Content-Type', 'application/pdf');*/

        /*$pdfContent = $pdf->Output($fileName.'.pdf', 'S');

        return 'data:application/pdf;base64,' . base64_encode($pdfContent);*/
    }
}