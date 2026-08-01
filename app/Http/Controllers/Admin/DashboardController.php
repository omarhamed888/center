<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Illuminate\View\View;
use Illuminate\Support\Facades\Cache;
use App\Models\Student;
use App\Models\Teacher;
use App\Models\Group;
use App\Models\Classroom;
use App\Models\Finance;
use App\Models\StudentTransactionDetail;
use App\Models\TeacherTransactionDetail;
use App\Models\AcademicYear;
use App\Models\GroupSchedule;
use Carbon\Carbon;

class DashboardController extends Controller
{
    public $academic_year_id, $guard, $userId;

    public function __construct()
    {
        $this->academic_year_id = getCurrentAcademicYear();
    }

    public function index(Request $request): View
    {
        $academicYearId = $this->academic_year_id;
        $now = Carbon::now();

        $data = Cache::remember("dashboard.metrics.{$academicYearId}", now()->addMinutes(5), function () use ($academicYearId, $now) {
            $studentsWithoutGroup = Student::where('active', 1)
                ->whereNotIn('id', function ($q) use ($academicYearId) {
                    return $q->select('student_groups.student_id')
                        ->from('groups')
                        ->join('student_groups', 'groups.id', '=', 'student_groups.group_id')
                        ->whereColumn('student_groups.academic_year_id', 'groups.academic_year_id')
                        ->where('student_groups.academic_year_id', $academicYearId)
                        ->pluck('student_groups.student_id')
                        ->toArray();
                })->count();

            $studentsWithGroup = Student::whereHas('student_group', function ($q) use ($academicYearId) {
                $q->join('groups', 'groups.id', '=', 'student_groups.group_id');
                $q->whereColumn('student_groups.academic_year_id', 'groups.academic_year_id');
                $q->where('student_groups.academic_year_id', $academicYearId);
            })->count();

            $totalStudents = Student::where('active', 1)->count();

            $studentsPaymentsQuery = StudentTransactionDetail::selectRaw('SUM(paid) as paid, SUM(discounted) as discounted, SUM(amount) as amount, SUM(remain) as remain, SUM(amount-paid-discounted-remain) as exempt, MONTH(payment_date) month')
                ->whereYear('payment_date', $now->year)
                ->orderBy('payment_date', 'ASC')
                ->groupBy('month')
                ->get();

            $studentsPayments = $studentsPaymentsQuery->keyBy('month')->toArray();
            $studentMonths = [];
            for ($i = 1; $i <= 12; $i++) {
                $studentMonths['paid'][$i] = $studentsPayments[$i]['paid'] ?? 0.00;
                $studentMonths['discounted'][$i] = $studentsPayments[$i]['discounted'] ?? 0.00;
                $studentMonths['exempt'][$i] = $studentsPayments[$i]['exempt'] ?? 0.00;
            }

            $teachersPaymentsQuery = TeacherTransactionDetail::selectRaw('SUM(paid) as paid, SUM(discounted) as discounted, SUM(bonus) as bonus, MONTH(payment_date) month')
                ->whereYear('payment_date', $now->year)
                ->orderBy('payment_date', 'ASC')
                ->groupBy('month')
                ->get();

            $teachersPayments = $teachersPaymentsQuery->keyBy('month')->toArray();
            $teacherMonths = [];
            for ($i = 1; $i <= 12; $i++) {
                $teacherMonths['paid'][$i] = $teachersPayments[$i]['paid'] ?? 0.00;
                $teacherMonths['discounted'][$i] = $teachersPayments[$i]['discounted'] ?? 0.00;
                $teacherMonths['bonus'][$i] = $teachersPayments[$i]['bonus'] ?? 0.00;
            }

            $endDate = $now;
            $startDate = $now->copy()->subMonths(6);

            $finance = Finance::whereBetween('finance_date', [$startDate, $endDate])->sum('value');
            $teachersPaymentsSum = TeacherTransactionDetail::whereBetween('payment_date', [$startDate, $endDate])->sum('total');
            $funds = StudentTransactionDetail::whereBetween('payment_date', [$startDate, $endDate])->sum('paid');
            $expenses = $finance + $teachersPaymentsSum;

            $studentsIds = Student::whereHas('student_group', function ($q) use ($academicYearId) {
                $q->join('groups', 'groups.id', '=', 'student_groups.group_id');
                $q->whereColumn('student_groups.academic_year_id', 'groups.academic_year_id');
                $q->where('student_groups.academic_year_id', $academicYearId);
            })->pluck('students.id')->toArray();

            $activeStudentsPayments = StudentTransactionDetail::whereIn('student_id', $studentsIds)
                ->whereHas('transaction', function ($q) use ($academicYearId) {
                    $q->where('student_transactions.academic_year_id', $academicYearId);
                })->sum('paid');

            $notActiveStudentsPayments = StudentTransactionDetail::whereNotIn('student_id', $studentsIds)
                ->whereHas('transaction', function ($q) use ($academicYearId) {
                    $q->where('student_transactions.academic_year_id', '!=', $academicYearId);
                })->sum('paid');

            return [
                'studentsWithoutGroup' => $studentsWithoutGroup,
                'studentsWithGroup' => $studentsWithGroup,
                'totalStudents' => $totalStudents,
                'totalTeachers' => Teacher::where('active', 1)->count(),
                'totalGroups' => Group::count(),
                'totalClassrooms' => Classroom::count(),
                'students' => Student::count(),
                'studentsPayments' => $studentsPaymentsQuery,
                'teachersPayments' => $teachersPaymentsQuery,
                'studentChart' => json_encode($studentMonths),
                'teacherChart' => json_encode($teacherMonths),
                'funds' => $funds,
                'expenses' => $expenses,
                'ratio' => $expenses != 0 ? number_format(($funds / $expenses) * 100, 2) : 0,
                'studentRatio' => $totalStudents != 0 ? number_format(($studentsWithGroup / $totalStudents) * 100, 0) : 0,
                'activeStudentsPayments' => $activeStudentsPayments,
                'notActiveStudentsPayments' => $notActiveStudentsPayments,
                'paymentRatio' => $notActiveStudentsPayments != 0 ? number_format(($activeStudentsPayments / $notActiveStudentsPayments) * 100, 0) : 0,
            ];
        });

        // initial empty array; events will be fetched lazily by calendarEvents()
        $data['calendarEvents'] = [];

        return view('admin.pages.dashboard', $data);
    }

    public function calendarEvents(Request $request)
    {
        $rangeStart = $request->has('start') ? Carbon::parse($request->get('start'))->startOfDay() : null;
        $rangeEnd = $request->has('end') ? Carbon::parse($request->get('end'))->endOfDay() : null;

        return response()->json($this->calendar($rangeStart, $rangeEnd));
    }

    public function calendar(?Carbon $rangeStart = null, ?Carbon $rangeEnd = null)
    {
        $this->userId = auth()->user()->id;
        $this->guard = auth()->getDefaultDriver();
        $currentAcademicYear = AcademicYear::where('start_date', '<=', Carbon::now())
            ->where('end_date', '>=', Carbon::now())
            ->first();

        if ($currentAcademicYear) {
            // cache calendar events per requested range to reduce DB hits while keeping old sessions visible
            $cacheKey = "dashboard.calendar.{$currentAcademicYear->id}." . optional($rangeStart)->format('Y-m-d') . '.' . optional($rangeEnd)->format('Y-m-d');
            return Cache::remember($cacheKey, now()->addMinutes(5), function () use ($currentAcademicYear, $rangeStart, $rangeEnd) {
                $groupSchedules = GroupSchedule::whereHas('group', function ($query) use ($currentAcademicYear) {
                    $query->where('academic_year_id', $currentAcademicYear->id)
                        ->whereHas('student_group');
                })
                ->with(['group.groupTeacherSubjects' => function ($query) use ($currentAcademicYear) {
                    $query->where('academic_year_id', $currentAcademicYear->id)
                        ->with(['teacher', 'subject']);
                }])
                ->get();

                return $groupSchedules->flatMap(function ($schedule) use ($currentAcademicYear, $rangeStart, $rangeEnd) {
                    $startOfYear = Carbon::parse($currentAcademicYear->start_date);
                    $endOfYear = Carbon::parse($currentAcademicYear->end_date);

                    // Render only the requested window to keep DOM light, but still allow old sessions by request
                    $renderStart = $rangeStart ? $rangeStart->copy() : Carbon::now()->startOfWeek(Carbon::SUNDAY);
                    $renderEnd = $rangeEnd ? $rangeEnd->copy() : Carbon::now()->addMonths(1);

                    if ($renderStart->lessThan($startOfYear)) {
                        $renderStart = $startOfYear;
                    }
                    if ($renderEnd->greaterThan($endOfYear)) {
                        $renderEnd = $endOfYear;
                    }

                    $dayOfWeek = $schedule->day_of_week;
                    $eventDate = $renderStart->copy()->startOfWeek(Carbon::SUNDAY)->addDays($dayOfWeek);

                    if ($eventDate->lessThan($startOfYear)) {
                        $eventDate->addWeek();
                    }

                    $events = [];
                    while ($eventDate->lessThanOrEqualTo($renderEnd)) {
                        $startTime = Carbon::parse($schedule->start_time)->format('H:i:s');
                        $endTime = Carbon::parse($schedule->end_time)->format('H:i:s');
                        $eventDateFormatted = $eventDate->format('Y-m-d');
                        $backgroundColor = '#007BFF';
                        $textColor = '#fff';

                        if ($eventDate->isToday()) {
                            $backgroundColor = '#28A745';
                        } elseif ($eventDate->isBefore(Carbon::today())) {
                            $backgroundColor = '#DC3545';
                        }

                        $groupTeacherSubject = $schedule->group->groupTeacherSubjects
                            ->where('subject_id', $schedule->subject_id)
                            ->where('academic_year_id', $currentAcademicYear->id)
                            ->first();

                        if ($groupTeacherSubject) {
                            $teacher = $groupTeacherSubject->teacher;
                            $subject = $groupTeacherSubject->subject;

                            $events[] = [
                                'id' => $schedule->id,
                                'title' => "{$schedule->group->name}",
                                'studyClass' => $schedule->group->study_class->name,
                                'classroom' => $schedule->group->classroom->name,
                                'subject' => $subject->name,
                                'teacher' => $teacher->name,
                                'start' => Carbon::parse($eventDateFormatted . ' ' . $startTime),
                                'end' => Carbon::parse($eventDateFormatted . ' ' . $endTime),
                                'backgroundColor' => $backgroundColor,
                                'borderColor' => $backgroundColor,
                                'textColor' => $textColor,
                            ];
                        }

                        $eventDate->addWeek();
                    }

                    return $events;
                });
            });
        }

        return [];
    }
}