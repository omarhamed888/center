<?php

namespace App\Providers;

use Illuminate\Support\ServiceProvider;
use App\Repositories\DBDepartmentsRepository;
use App\Repositories\DBTeachersRepository;
use App\Repositories\DBStudentsRepository;
use App\Repositories\DBStudyClassesRepository;
use App\Repositories\DBSubjectsRepository;
use App\Repositories\DBClassroomsRepository;
use App\Repositories\DBStudentBehaviorsRepository;
use App\Repositories\DBTypesRepository;
use App\Repositories\DBHomeworkStatusRepository;
use App\Repositories\DBStudentGroupsRepository;
use App\RepositoryInterface\StudentGroupInterface;
use App\Repositories\DBExpensesTypesRepository;
use App\Repositories\DBPaymentStatusRepository;
use App\Repositories\DBAcademicYearRepository;
use App\RepositoryInterface\GradeRepositoryInterface;
use App\Repositories\DBGradeRepository;
use App\Repositories\DBExamEnrollmentGradesRepository;
use App\Repositories\DBGradeSettingsRepository;
use App\Repositories\DBGroupsRepository;
use App\Repositories\DBGroupScheduleRepository;
use App\RepositoryInterface\GroupScheduleInterface;
use App\Repositories\DBExamGradesRepository;
use App\Repositories\DBExamEnrollmentRepository;
use App\Repositories\DBFinancesRepository;
use App\Repositories\DBGroupSessionRepository;
use App\RepositoryInterface\GroupSessionInterface;
use App\Repositories\DBStudentTransactionRepository;
use App\RepositoryInterface\StudentTransactionInterface;
use App\Repositories\DBGroupTransactionRepository;
use App\RepositoryInterface\GroupTransactionInterface;
use App\Repositories\DBDailyFollowUpRepository;
use App\RepositoryInterface\ExamEnrollmentInterface;
use App\Repositories\DBTeacherGroupTransactionRepository;
use App\RepositoryInterface\TeacherGroupTransactionInterface;
use App\Repositories\DBDailyStudysRepository;
use App\Repositories\DBTotalGradesRepository;

class RepositoryServiceProvider extends ServiceProvider
{
    /**
     * Register services.
     */
    public function register(): void
    {
        $this->app->bind('DepartmentCrudRepository', function($app) {
            return new DBDepartmentsRepository();
        });

        $this->app->bind('TeacherCrudRepository', function($app) {
            return new DBTeachersRepository();
        });

        $this->app->bind('StudentCrudRepository', function($app) {
            return new DBStudentsRepository();
        });

        $this->app->bind('StudyClassCrudRepository', function($app) {
            return new DBStudyClassesRepository();
        });

        $this->app->bind('SubjectCrudRepository', function($app) {
            return new DBSubjectsRepository();
        });

        $this->app->bind('ClassroomCrudRepository', function($app) {
            return new DBClassroomsRepository();
        });

        $this->app->bind('StudentBehaviorsCrudRepository', function($app) {
            return new DBStudentBehaviorsRepository();
        });

        $this->app->bind('TypeCrudRepository', function($app) {
            return new DBTypesRepository();
        });

        $this->app->bind('HomeworkStatusCrudRepository', function($app) {
            return new DBHomeworkStatusRepository();
        });

        $this->app->bind('GradeSettingsCrudRepository', function($app) {
            return new DBGradeSettingsRepository();
        });

        $this->app->bind('ExpensesTypeCrudRepository', function($app) {
            return new DBExpensesTypesRepository();
        });

        $this->app->bind('PaymentStatusCrudRepository', function($app) {
            return new DBPaymentStatusRepository();
        });

        $this->app->bind('AcademicYearCrudRepository', function($app) {
            return new DBAcademicYearRepository();
        });

        $this->app->bind('GroupsCrudRepository', function($app) {
            return new DBGroupsRepository();
        });

        $this->app->bind('financesCrudRepository', function($app) {
            return new DBFinancesRepository();
        });

        $this->app->bind('examGradesCrudRepository', function($app) {
            return new DBExamGradesRepository();
        });

        $this->app->bind('DailyFollowUpCrudRepository', function($app) {
            return new DBDailyFollowUpRepository();
        });

        $this->app->bind('DailyStudysCrudRepository', function($app) {
            return new DBDailyStudysRepository();
        });

        $this->app->bind('TotalGradesCrudRepository', function($app) {
            return new DBTotalGradesRepository();
        });

        $this->app->bind(ExamEnrollmentInterface::class, DBExamEnrollmentRepository::class);

        $this->app->bind(StudentGroupInterface::class, DBStudentGroupsRepository::class);

        // $this->app->bind(GradeRepositoryInterface::class, DBGradeRepository::class);

        $this->app->bind(GradeRepositoryInterface::class, DBExamEnrollmentGradesRepository::class);

        $this->app->bind(GroupScheduleInterface::class, DBGroupScheduleRepository::class);

        $this->app->bind(GroupSessionInterface::class, DBGroupSessionRepository::class);

        $this->app->bind(StudentTransactionInterface::class, DBStudentTransactionRepository::class);

        $this->app->bind(GroupTransactionInterface::class, DBGroupTransactionRepository::class);

        $this->app->bind(TeacherGroupTransactionInterface::class, DBTeacherGroupTransactionRepository::class);
    }

    /**
     * Bootstrap services.
     */
    public function boot(): void
    {
        //
    }
}
