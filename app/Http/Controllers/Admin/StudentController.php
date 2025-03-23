<?php

namespace App\Http\Controllers\Admin;

use App\Models\Student;
use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Illuminate\Http\RedirectResponse;
use Modules\AdminRoleAuthModule\RepositoryInterface\RolesRepositoryInterface;
use App\Http\Requests\Student\StudentRequest;
use App\Http\Requests\Student\StudentUpdateAccountRequest;
use App\Http\Requests\Student\StudentUpdatePasswordRequest;
use Illuminate\Routing\Controllers\HasMiddleware;
use Illuminate\Routing\Controllers\Middleware;
use Illuminate\Support\Facades\App;
use Illuminate\View\View;
use App\Imports\StudentImport;
use Maatwebsite\Excel\Validators\ValidationException;
use DataTables;
use Excel;

class StudentController extends Controller implements HasMiddleware
{
    protected $studentRepository;
    protected $roleRepository;
    protected $typeRepository;
    protected $groupRepository;
    protected $paymentStatusRepository;

    public static function middleware(): array
    {
        return [
            new Middleware('permission:View Students', only: ['index']),
            new Middleware('permission:Create Students', only: ['create', 'store']),
            new Middleware('permission:Edit Students', only: ['edit', 'update', 'changeActive']),
            new Middleware('permission:Delete Students', only: ['destroy'])
        ];
    }

    public function __construct(RolesRepositoryInterface $roleRepository)
    {
        $this->studentRepository = App::make('StudentCrudRepository');
        $this->typeRepository = App::make('TypeCrudRepository');
        $this->roleRepository = $roleRepository;
        $this->groupRepository = App::make('GroupsCrudRepository');
        $this->paymentStatusRepository = App::make('PaymentStatusCrudRepository');
    }

    /**
     * Display a listing of the resource.
     */
    public function index(Request $request)
    {
        if( $request->ajax() ) {
            $student = $this->studentRepository->getAll();
            return DataTables::of($student)
                ->addColumn('role', function ($student) {
                    return $student->role->name ?? __('Without Role');
                })
                ->addColumn('actions', 'admin.pages.student.partials.actions')
                ->addColumn('active', 'admin.pages.student.partials.active')
                ->rawColumns(['actions', 'active', 'role'])
                ->make(true);
        }
        return view('admin.pages.student.index');
    }

    /**
     * Show the form for creating a new resource.
     */
    public function create(): View
    {
        $roles = $this->roleRepository->getRolesByGuard('student');
        $types = $this->typeRepository->getActiveRecords();
        $groups = $this->groupRepository->getActiveGroupsWithSchedule();
        $paymentStatus = $this->paymentStatusRepository->getActiveRecords()->whereIn('id', [1, 2, 3]);
        
        return view('admin.pages.student.create', compact('roles', 'types', 'groups', 'paymentStatus'));
    }

    /**
     * Store a newly created resource in storage.
     */
    public function store(StudentRequest $request): RedirectResponse
    {
        try {
            $record = $this->studentRepository->create($request->validated());
            if ($record)
                toastr()->success(__('Record successfully created.'));
            else
                return redirect()->back();
        } catch (\Exception $e) {
            //dd($e->getMessage());
            toastr()->error(__('Something went wrong.'));
        }
        if ($request->save == 'new') {
            return redirect()->route(auth()->getDefaultDriver().'.students.create');
        } elseif ($request->save == 'close') {
            return redirect()->route(auth()->getDefaultDriver().'.students.index');
        }

        return redirect()->route(auth()->getDefaultDriver().'.students.edit', $record->id);
    }

    /**
     * Display the specified resource.
     */
    public function show($id)
    {
        if ($id != auth()->guard('student')->user()->id) {
            toastr()->error(__('It is not your profile to edit.'));
            return redirect(route(auth()->getDefaultDriver().'.students.show', auth()->guard('student')->user()->id));
        }
        return view('admin.pages.student.show');
    }

    /**
     * Show the form for editing the specified resource.
     */
    public function edit($id): View
    {
        $student = $this->studentRepository->findById($id);
        $roles = $this->roleRepository->getRolesByGuard('student');
        $types = $this->typeRepository->getActiveRecords();
        $groups = $this->groupRepository->getActiveGroupsWithSchedule();
        $paymentStatus = $this->paymentStatusRepository->getActiveRecords()->whereIn('id', [1, 2, 3]);

        return view('admin.pages.student.edit', compact('student', 'roles', 'types', 'groups', 'paymentStatus'));
    }

    /**
     * Update the specified resource in storage.
     */
    public function update(StudentRequest $request, $student): RedirectResponse
    {
        try {
            $record = $this->studentRepository->update($student, $request->validated());
            if ($record)
                toastr()->success(__('Record successfully updated.'));
            else
                return redirect()->back();
        } catch (\Exception $e) {
            //dd($e->getMessage());
            toastr()->error(__('Something went wrong.'));
        }
        if ($request->save == 'new') {
            return redirect()->route(auth()->getDefaultDriver().'.students.create');
        } elseif ($request->save == 'close') {
            return redirect()->route(auth()->getDefaultDriver().'.students.index');
        }

        return redirect()->back();
    }

    /**
     * Remove the specified resource from storage.
     */
    public function destroy($id): RedirectResponse
    {
        try {
            $return = $this->studentRepository->delete($id);
            if (!$return)
                toastr()->error(__('You cannot delete your own account.'));
            else
                toastr()->success(__('Record successfully deleted.'));
        } catch (\Exception $e) {
            toastr()->error(__('Something went wrong.'));
        }
        return redirect()->back();
    }

    public function changeActive(Request $request)
    {
        try {
            return $this->studentRepository->active($request->id, $request->value);
        } catch (\Exception $e) {
            return response()->json( array('type' => 'error', 'text' => __('Something went wrong.')) );
        }
    }

    public function updateAccount(StudentUpdateAccountRequest $request)
    {
        try {
            $record = $this->studentRepository->updateAccount($request->validated());
            toastr()->success(__('Record successfully updated.'));
        } catch (\Exception $e) {
            toastr()->error(__('Something went wrong.'));
        }
        return redirect()->back();
    }

    public function updatePassword(StudentUpdatePasswordRequest $request)
    {
        try {
            $record = $this->studentRepository->updatePassword($request->validated());
            if ($record)
                toastr()->success(__('Record successfully updated.'));
        } catch (\Exception $e) {
            toastr()->error(__('Something went wrong.'));
        }
        return redirect()->back();
    }

    public function importExcel(Request $request)
    {
        try {
            $request->validate([
                'excel_file' => 'required|mimes:xls,xlsx',
            ]);

            session()->forget('import_errors');
            $record = Excel::import(new StudentImport, $request->file('excel_file'));

            if ($record) {
                toastr()->success(__('Records successfully imported.'));
            }
        } catch (ValidationException $e) {
            $failures = $e->failures();
            $errors = [];

            foreach ($failures as $failure) {
                $errors[] = [
                    'row' => $failure->row(),
                    'error' => $failure->errors()[0],
                ];
            }
            session()->flash('import_errors', $errors);
            return redirect()->route('admin.students.index');
        } 
        return redirect()->route('admin.students.index');
    }

}
