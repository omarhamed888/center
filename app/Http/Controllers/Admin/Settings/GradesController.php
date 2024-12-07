<?php

namespace App\Http\Controllers\Admin\Settings;

use App\Models\Grades;
use App\Http\Requests\GradesRequest;
use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Illuminate\Http\RedirectResponse;
use Illuminate\Routing\Controllers\HasMiddleware;
use Illuminate\Routing\Controllers\Middleware;
use Illuminate\Support\Facades\App;
use App\RepositoryInterface\GradeRepositoryInterface;
use Illuminate\View\View;
use DataTables;

class GradesController extends Controller implements HasMiddleware
{
    protected $gradeRepository;
    protected $subjectRepository;

    public static function middleware(): array
    {
        return [
            /*new Middleware('permission:View Grades', only: ['index']),
            new Middleware('permission:Create Grades', only: ['create', 'store']),
            new Middleware('permission:Edit Grades', only: ['edit', 'update']),
            new Middleware('permission:Delete Grades', only: ['destroy'])*/
        ];
    }

    public function __construct(GradeRepositoryInterface $gradeRepository)
    {
        $this->gradeRepository = $gradeRepository;
        $this->subjectRepository = App::make('SubjectCrudRepository');
    }

    /**
     * Display a listing of the resource.
     */
    public function index(Request $request)
    {
        if( $request->ajax() ) {
            $grades = $this->gradeRepository->getAll();
            return DataTables::of($grades)
                ->addColumn('actions', 'admin.pages.grade-system.partials.actions')
                ->rawColumns(['actions'])
                ->make(true);
        }
        return view('admin.pages.grade-system.index');
    }

    /**
     * Show the form for creating a new resource.
     */
    public function create(): View
    {
        return view('admin.pages.grade-system.create');
    }

    /**
     * Store a newly created resource in storage.
     */
    public function store(StoreGradesRequest $request)
    {
        //
    }

    /**
     * Display the specified resource.
     */
    public function show(Grades $grades)
    {
        //
    }

    /**
     * Show the form for editing the specified resource.
     */
    public function edit(Grades $grades)
    {
        //
    }

    /**
     * Update the specified resource in storage.
     */
    public function update(UpdateGradesRequest $request, Grades $grades)
    {
        //
    }

    /**
     * Remove the specified resource from storage.
     */
    public function destroy(Grades $grades)
    {
        //
    }
}
