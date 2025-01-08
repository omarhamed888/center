<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Illuminate\View\View;
use App\Models\Student;
use App\Models\Teacher;
use App\Models\Group;
use App\Models\Classroom;
use App\Models\Finance;
use App\Models\StudentTransactionDetail;
use App\Models\TeacherTransactionDetail;
use Carbon\Carbon;

class DashboardController extends Controller
{
    public $academic_year_id;

    public function __construct()
    {
        $this->academic_year_id = getCurrentAcademicYear();
    }

    public function index(Request $request): View
    {

        $data['studentsWithoutGroup'] = Student::where('active', 1)
            ->whereNotIn('id', function ($q) {
                return $q->select('student_groups.student_id')
                    ->from('groups')
                    ->join('student_groups', 'groups.id', '=', 'student_groups.group_id')
                    ->whereColumn('student_groups.academic_year_id', 'groups.academic_year_id')
                    ->where('student_groups.academic_year_id', $this->academic_year_id)
                    ->pluck('student_groups.student_id')
                    ->toArray();
            })->count();

        $data['studentsWithGroup'] = Student::whereHas('student_group', function ($q) {
                    $q->join('groups', 'groups.id', '=', 'student_groups.group_id');
                    $q->whereColumn('student_groups.academic_year_id', 'groups.academic_year_id');
                    $q->where('student_groups.academic_year_id', $this->academic_year_id);
                })->count();

        $data['totalStudents'] = Student::where('active', 1)->count();
        $data['totalTeachers'] = Teacher::where('active', 1)->count();
        $data['totalGroups'] = Group::count();
        $data['totalClassrooms'] = Classroom::count();
        $data['students'] = Student::count();

        $studentsPayments = StudentTransactionDetail::selectRaw('SUM(paid) as paid, SUM(discounted) as discounted, SUM(amount) as amount, SUM(remain) as remain, SUM(amount-paid-discounted-remain) as exempt, MONTH(payment_date) month')
                ->whereYear('payment_date', Carbon::now()->year)
                ->orderBy('payment_date', 'ASC')
                ->groupBy('month')
                ->get();
        $data['studentsPayments'] = $studentsPayments;
        $studentsPayments = $studentsPayments ->keyBy('month')->toArray();

        $month = [];
        for($i = 1; $i <= 12; $i++) {
            if ( !empty($studentsPayments[$i]) ) {
                $month['paid'][$i] = $studentsPayments[$i]['paid'];
                $month['discounted'][$i] = $studentsPayments[$i]['discounted'];
                $month['exempt'][$i] = $studentsPayments[$i]['exempt'];
            } else {
                $month['paid'][$i] = 0.00;
                $month['discounted'][$i] = 0.00;
                $month['exempt'][$i] = 0.00;
            }
        }
        $data['studentChart'] = json_encode($month);

        $teachersPayments = TeacherTransactionDetail::selectRaw('SUM(paid) as paid, SUM(discounted) as discounted, SUM(bonus) as bonus, MONTH(payment_date) month')
                ->whereYear('payment_date', Carbon::now()->year)
                ->orderBy('payment_date', 'ASC')
                ->groupBy('month')
                ->get();
        $data['teachersPayments'] = $teachersPayments;
        $teachersPayments = $teachersPayments ->keyBy('month')->toArray();

        $month = [];
        for($i = 1; $i <= 12; $i++) {
            if ( !empty($teachersPayments[$i]) ) {
                $month['paid'][$i] = $teachersPayments[$i]['paid'];
                $month['discounted'][$i] = $teachersPayments[$i]['discounted'];
                $month['bonus'][$i] = $teachersPayments[$i]['bonus'];
            } else {
                $month['paid'][$i] = 0.00;
                $month['discounted'][$i] = 0.00;
                $month['bonus'][$i] = 0.00;
            }
        }
        $data['teacherChart'] = json_encode($month);

        $endDate = now();
        $startDate = now()->subMonths(6);

        $finance = Finance::whereBetween('finance_date', [$startDate, $endDate])->sum('value');
        $teachersPayments = TeacherTransactionDetail::whereBetween('payment_date', [$startDate, $endDate])->sum('total');
        $data['funds'] = StudentTransactionDetail::whereBetween('payment_date', [$startDate, $endDate])->sum('paid');
        $data['expenses'] = $finance + $teachersPayments;
        if ($data['expenses'] != 0) {  
            $data['ratio'] = number_format(($data['funds'] / $data['expenses']) * 100, 2);
        } else {
            $data['ratio'] = 0;  
        }

        if ($data['totalStudents'] != 0) {  
            $data['studentRatio'] = number_format(($data['studentsWithGroup'] / $data['totalStudents']) * 100, 0);
        } else {
            $data['studentRatio'] = 0;  
        }

        $studentsIds = Student::whereHas('student_group', function ($q) {
                    $q->join('groups', 'groups.id', '=', 'student_groups.group_id');
                    $q->whereColumn('student_groups.academic_year_id', 'groups.academic_year_id');
                    $q->where('student_groups.academic_year_id', $this->academic_year_id);
                })->pluck('students.id')->toArray();

        $data['activeStudentsPayments'] = StudentTransactionDetail::whereIn('student_id', $studentsIds)
                ->whereHas('transaction', function ($q) {
                    $q->where('student_transactions.academic_year_id', $this->academic_year_id);
                })->sum('paid');
        $data['notActiveStudentsPayments'] = StudentTransactionDetail::whereNotIn('student_id', $studentsIds)
                ->whereHas('transaction', function ($q) {
                    $q->where('student_transactions.academic_year_id', '!=',$this->academic_year_id);
                })->sum('paid');
        if ($data['notActiveStudentsPayments'] != 0) {  
            $data['paymentRatio'] = number_format(($data['activeStudentsPayments'] / $data['notActiveStudentsPayments']) * 100, 0);
        } else {
            $data['paymentRatio'] = 0;  
        }

        return view('admin.pages.dashboard', $data);
    }
}
