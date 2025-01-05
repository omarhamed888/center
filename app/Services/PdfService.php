<?php

namespace App\Services;

use TCPDF;

class PdfService
{
    public function generatePdf($data, $title, $viewName, $fileName)
    {
        $pdf = new TCPDF(PDF_PAGE_ORIENTATION, PDF_UNIT, PDF_PAGE_FORMAT, true, 'UTF-8', false);
        $pdf->SetCreator(PDF_CREATOR);
        $pdf->SetAuthor($settings['site_name']->value??config('app.name'));
        $pdf->SetTitle($title);
        $pdf->SetSubject($fileName);

        $pdf->AddPage();
        $html = view('admin.pages.reports.print.'.$viewName, compact('data', 'title'))->render();
        $pdf->writeHTML($html, true, false, true, false, '');

        return $pdf->Output($fileName.'.pdf', 'I');
    }
}