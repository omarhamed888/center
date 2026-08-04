<?php
use Illuminate\Support\Facades\Route;
use App\Http\Controllers\Admin\DashboardController;
use App\Http\Controllers\Admin\TeacherController;
use App\Http\Controllers\Admin\StudentController;
use App\Http\Controllers\Admin\Settings\DepartmentController;
use App\Http\Controllers\Admin\Settings\StudyClassController;
use App\Http\Controllers\Admin\Settings\SubjectController;
use App\Http\Controllers\Admin\Settings\ClassroomController;
use App\Http\Controllers\Admin\Settings\StudentBehaviorController;
use App\Http\Controllers\Admin\Settings\TypeController;
use App\Http\Controllers\Admin\Settings\HomeworkStatusController;
use App\Http\Controllers\Admin\Settings\GradeSettingController;
use App\Http\Controllers\Admin\Settings\ExpensesTypeController;
use App\Http\Controllers\Admin\Settings\PaymentStatusController;
use App\Http\Controllers\Admin\Settings\GradesController;
use App\Http\Controllers\Admin\Settings\AcademicYearController;
use App\Http\Controllers\Admin\StudentAffairs\StudentGroupController;
use App\Http\Controllers\Admin\StudentAffairs\GroupController;
use App\Http\Controllers\Admin\StudentAffairs\GroupScheduleController;
use App\Http\Controllers\Admin\StudentAffairs\ExamEnrollmentController;
use App\Http\Controllers\Admin\StudentAffairs\ExamGradesController;
use App\Http\Controllers\Admin\StudentAffairs\GroupSessionController;
use App\Http\Controllers\Admin\FinancialManagement\ExpensesController;
use App\Http\Controllers\Admin\ReportsController;
use App\Http\Controllers\Admin\FinancialManagement\GroupTransactionController;
use App\Http\Controllers\Admin\FinancialManagement\StudentTransactionController;
use App\Http\Controllers\Admin\FinancialManagement\TeacherGroupTransactionController;
use App\Http\Controllers\Admin\NotificationController;
use App\Http\Controllers\Admin\SheetsController;
use App\Http\Controllers\Admin\Settings\DailyStudyController;
use App\Http\Controllers\Admin\Settings\TotalGradeController;

Route::get('/dashboard/calendar/events', [DashboardController::class, 'calendarEvents'])->name('dashboard.calendar');
Route::get('/{home?}', [DashboardController::class, 'index'])->where('home', 'dashboard')->name('dashboard');

Route::prefix('settings')->group(function () {
	// Depaetments Settings
	Route::resource('departments', DepartmentController::class)->except(['create', 'edit', 'show']);
	Route::post('departments/changeActive', [DepartmentController::class, 'changeActive'])->name('department-active');

	// Classes Settings
	Route::resource('study-classes', StudyClassController::class)->except(['create', 'edit', 'show']);
	Route::post('study-classes/changeActive', [StudyClassController::class, 'changeActive'])->name('study-class-active');

	// Subjects Settings
    Route::resource('subjects', SubjectController::class)->except(['create', 'edit', 'show']);
	Route::post('subjects/changeActive', [SubjectController::class, 'changeActive'])->name('subject-active');

    // Classrooms Settings
    Route::resource('classrooms', ClassroomController::class)->except(['create', 'edit', 'show']);
	Route::post('classrooms/changeActive', [ClassroomController::class, 'changeActive'])->name('classroom-active');

    // Student Behaviors Settings
    Route::resource('student-behaviors', StudentBehaviorController::class)->except(['create', 'edit', 'show']);
	Route::post('student-behaviors/changeActive', [StudentBehaviorController::class, 'changeActive'])->name('student-behavior-active');

	// Daily Studys Settings
	Route::resource('daily-studies', DailyStudyController::class)->except(['create', 'edit', 'show']);
	Route::post('daily-studies/changeActive', [DailyStudyController::class, 'changeActive'])->name('daily-study-active');

	//Types Settings
    Route::resource('types', TypeController::class)->except(['create', 'edit', 'show']);
	Route::post('types/changeActive', [TypeController::class, 'changeActive'])->name('type-active');

	// Student Homework Status
    Route::resource('homework-status', HomeworkStatusController::class)->except(['create', 'edit', 'show']);
	Route::post('homework-status/changeActive', [HomeworkStatusController::class, 'changeActive'])->name('homework-status-active');

    // Student Expenses Types
    Route::resource('expenses-types', ExpensesTypeController::class)->except(['create', 'edit', 'show']);
	Route::post('expenses-types/changeActive', [ExpensesTypeController::class, 'changeActive'])->name('expenses-type-active');

    // Student Payment Status
    Route::resource('payment-status', PaymentStatusController::class)->except(['create', 'edit', 'show']);
	Route::post('payment-status/changeActive', [PaymentStatusController::class, 'changeActive'])->name('payment-status-active');

	// Academic Years Settings
    Route::resource('academic-years', AcademicYearController::class)->except(['create', 'edit', 'show']);
	Route::post('academic-years/changeActive', [AcademicYearController::class, 'changeActive'])->name('academic-years-active');

	// Grades Settings
    Route::resource('grades', GradesController::class);

	Route::resource('grade-settings', GradeSettingController::class)->except(['create', 'edit', 'show']);
	Route::post('grade-settings/changeActive', [GradeSettingController::class, 'changeActive'])->name('grade-settings-active');

	// Total Grades Settings
    Route::resource('total-grades', TotalGradeController::class);
	Route::post('total-grades/changeActive', [TotalGradeController::class, 'changeActive'])->name('total-grades-active');
});

Route::prefix('student-affairs')->group(function () {
	// Groups
	Route::resource('groups', GroupController::class);

	// Group Schedules
	Route::resource('group-schedules', GroupScheduleController::class)->names(['edit' => 'group-schedules.resource-edit', 'update' => 'group-schedules.resource-update', 'destroy' => 'group-schedules.resource-destroy']);
	Route::get('group-schedules/{group_id}/{subject_id}/edit', [GroupScheduleController::class, 'edit'])->name('group-schedules.edit');
	Route::put('group-schedules/{group_id}/{subject_id}/update', [GroupScheduleController::class, 'update'])->name('group-schedules.update');
	Route::delete('group-schedules/{group_id}/{subject_id}', [GroupScheduleController::class, 'destroy'])->name('group-schedules.destroy');

	// Students Groups
	Route::resource('student-groups', StudentGroupController::class);

	// Group Sessions
	Route::resource('group-sessions', GroupSessionController::class);
	Route::get('group-sessions/{id}/dailyFollowUp', [GroupSessionController::class, 'dailyFollowUp'])->name('group-sessions.dailyFollowUp');
	Route::post('group-sessions/student-attendance/{session_id}', [GroupSessionController::class, 'updateStudentAttendance'])->name('group-sessions.student-attendance');
	Route::post('group-sessions/daily-follow-up/{session_id}', [GroupSessionController::class, 'updateDailyFollowUp'])->name('group-sessions.daily-follow-up');

	// Exam Enrollment
	Route::resource('exam-enrollment', ExamEnrollmentController::class);
	Route::get('/exam-enrollment/download/{id}', [ExamEnrollmentController::class, 'downloadExam'])->name('exam-enrollment.download');
	// Route::post('exam-enrollment/download-excel',[ExamEnrollmentController::class, 'downloadExcel'])->name('download-excel');
	// Route::post('/grades-excel', [ExamEnrollmentController::class, 'GradesExcel'])->name('grades-excel');
	Route::get('/download-grade-excel/{examId}', [ExamEnrollmentController::class, 'downloadGradeExcel'])->name('download-grade-excel');
	Route::post('/upload-exam-grades', [ExamEnrollmentController::class, 'uploadExamGrades'])->name('upload-exam-grades');

	// Exam Grades
	Route::resource('exam-grade', ExamGradesController::class);
    Route::get('exam-grade/{id}/check-grade', [App\Http\Controllers\Admin\StudentAffairs\ExamGradesController::class, 'checkGrade'])->name('exam-grade.checkGrade');
});

Route::prefix('financial-management')->group(function () {
	// Expances
    Route::resource('expences', ExpensesController::class);

    // Student Transactions
    Route::resource('group-transactions', GroupTransactionController::class);
    Route::get('group-transactions/{id}/print', [GroupTransactionController::class, 'print'])->name('group-transactions.print');
    Route::controller(StudentTransactionController::class)->group(function () {
    	Route::get('student-transactions', 'index')->name('student-transactions.index');
    	Route::get('student-transactions/create', 'create')->name('student-transactions.create');
    	Route::post('student-transactions/store', 'store')->name('student-transactions.store');
    	Route::get('student-transactions/edit/{group_id}/{student_id}', 'edit')->name('student-transactions.edit');
    	Route::put('student-transactions/update/{group_id}/{student_id}', 'update')->name('student-transactions.update');
		Route::delete('student-transactions/{group_id}/{student_id}/{academic_year_id}', 'destroy')->name('student-transactions.destroy');
		Route::get('student-transactions/{group_id}/{student_id}/print', 'print')->name('student-transactions.print');
    });

    // Teacher Transactions
    Route::resource('teacher-group-transactions', TeacherGroupTransactionController::class);
});

Route::prefix('reports')->group(function () {
    Route::get('daily-follow-up', [ReportsController::class, 'dailyFollowUp'])->name('daily-follow-up');
	Route::get('daily-follow-up/export', [ReportsController::class, 'exportDailyFollowUpPdf'])
		->middleware('signed')
		->name('daily-follow-up.export');
	Route::get('attendance-absence', [ReportsController::class, 'AttendanceAbsence'])->name('attendance-absence');
	Route::get('attendance-absence/export', [ReportsController::class, 'exportAttendancePdf'])
		->middleware('signed')
		->name('attendance-absence.export');
    Route::get('center-expenses', [ReportsController::class, 'CenterExpenses'])->name('center-expenses');
    Route::get('students-payments', [ReportsController::class, 'studentsPayments'])->name('students-payments');
    Route::get('teachers-payments', [ReportsController::class, 'teachersPayments'])->name('teachers-payments');
    Route::get('students-without-groups', [ReportsController::class, 'studentsWithoutGroups'])->name('students-without-groups');
    Route::get('students-with-groups', [ReportsController::class, 'studentsWithGroups'])->name('students-with-groups');
    Route::get('students-grades', [ReportsController::class, 'studentsGrades'])->name('students-grades');
    Route::get('students', [ReportsController::class, 'studentsReport'])->name('students');
    Route::get('teachers', [ReportsController::class, 'teachersReport'])->name('teachers');
    Route::get('statistics', [ReportsController::class, 'statistics'])->name('statistics');
    Route::get('schedules', [ReportsController::class, 'schedules'])->name('schedules');
    Route::get('track-financials', [ReportsController::class, 'trackFinancials'])->name('track-financials')->middleware('authorization.track-financials');
	Route::get('detailes-student-report', [ReportsController::class, 'detailesStudentReport'])->name('detailes-student-report');
	Route::get('detailes-student-report/export', [ReportsController::class, 'exportFullStudentReportPdf'])
		->middleware('signed')
		->name('detailes-student-report.export');
	Route::get('student-report-in-all-groups', [ReportsController::class, 'stidentReportInAllGroups'])->name('student-in-all-groups');
	Route::get('exam-grades', [ReportsController::class, 'examGradesReport'])->name('exam-grades');
	Route::get('monthly-student-report', [ReportsController::class, 'monthlyStudentReport'])->name('monthly-student-report');

    //PDF Print
    Route::get('print', [ReportsController::class, 'print'])->name('print');
});

Route::prefix('sheets-management')->group(function () {
    Route::get('transaction-sheet', [SheetsController::class, 'transactions'])->name('transaction-sheet');
	Route::get('exam-grades-sheet', [SheetsController::class, 'examGrades'])->name('exam-grades-sheet');
	Route::get('attendance-sheet', [SheetsController::class, 'attendance'])->name('attendance-sheet');
	Route::get('student-sheet', [SheetsController::class, 'student'])->name('student-sheet');
	Route::get('late-due-sheet', [SheetsController::class, 'lateDues'])->name('late-due-sheet');
	Route::get('students-codes-sheet', [SheetsController::class, 'studentsCodes'])->name('students-codes-sheet');
});

Route::prefix('users')->group(function () {
	//Teacher
	Route::resource('teachers', TeacherController::class);
	Route::post('teachers/changeActive', [TeacherController::class, 'changeActive'])->name('teacher-active');
    Route::post('teachers/updateAccount', [TeacherController::class, 'updateAccount'])->name('teacher-update-account');
    Route::post('teachers/updatePassword', [TeacherController::class, 'updatePassword'])->name('teacher-update-password');

    //Student
    Route::resource('students', StudentController::class);
    Route::post('students/upload-excel',[StudentController::class, 'importExcel'])->name('upload-excel');
	Route::post('students/changeActive', [StudentController::class, 'changeActive'])->name('student-active');
    Route::post('students/updateAccount', [StudentController::class, 'updateAccount'])->name('student-update-account');
    Route::post('students/updatePassword', [StudentController::class, 'updatePassword'])->name('student-update-password');
});

Route::post('/notifications/mark-as-seen/{id}', [NotificationController::class, 'markAsSeen'])
    ->name('student.markAsSeen');
