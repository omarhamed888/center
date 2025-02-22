<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Illuminate\Http\RedirectResponse;
use Illuminate\Routing\Controllers\HasMiddleware;
use Illuminate\Routing\Controllers\Middleware;
use Illuminate\View\View;
use App\Models\Student;
use App\Models\Classroom;
use App\Models\Teacher;
use App\Models\StudyClass;
use App\Models\Group;
use App\Models\GroupSchedule;
use Mpdf\Mpdf;
use DataTables;

class sheetsController extends Controller implements HasMiddleware
{
    public static function middleware(): array
    {
        return [
            new Middleware('permission:View Transactions', only: ['Transactions']),
        ];
    }

    /**
     * Display a listing of the resource.
     */
    public function Transactions(Request $request)
    {
        return view('admin.pages.sheets.transactions');
    }
}
