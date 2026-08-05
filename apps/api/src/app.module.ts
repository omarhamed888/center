import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { config as loadEnv } from 'dotenv';
import { resolve } from 'path';
import { validateEnvironment } from './config/env.validation';
import { DatabaseModule } from './database/database.module';
import { HealthModule } from './health/health.module';
import { StructuredLogger } from './observability/structured-logger.service';
import { RequestIdMiddleware } from './common/middleware/request-id.middleware';
import { AuthModule } from './auth/auth.module';
import { AuthorizationModule } from './authorization/authorization.module';
import { AcademicYearsModule } from './settings/academic-years/academic-years.module';
import { BehaviorsModule } from './settings/behaviors/behaviors.module';
import { ClassroomsModule } from './settings/classrooms/classrooms.module';
import { DepartmentsModule } from './settings/departments/departments.module';
import { HomeworkStatusesModule } from './settings/homework-statuses/homework-statuses.module';
import { ExpenseTypesModule } from './settings/expense-types/expense-types.module';
import { GradesModule } from './settings/grades/grades.module';
import { DailyStudiesModule } from './settings/daily-studies/daily-studies.module';
import { LanguagesModule } from './settings/languages/languages.module';
import { GeneralSettingsModule } from './settings/general/general-settings.module';
import { PaymentStatusesModule } from './settings/payment-statuses/payment-statuses.module';
import { StudyClassesModule } from './settings/study-classes/study-classes.module';
import { SubjectGradesModule } from './settings/subject-grades/subject-grades.module';
import { SubjectsModule } from './settings/subjects/subjects.module';
import { TotalGradesModule } from './settings/total-grades/total-grades.module';
import { TypesModule } from './settings/types/types.module';
import { AdminsModule } from './people/admins/admins.module';
import { TeachersModule } from './people/teachers/teachers.module';
import { StudentsModule } from './people/students/students.module';
import { GroupsModule } from './groups/groups/groups.module';
import { GroupSchedulesModule } from './groups/group-schedules/group-schedules.module';
import { GroupSessionsModule } from './groups/group-sessions/group-sessions.module';
import { StudentGroupsModule } from './groups/student-groups/student-groups.module';
import { ExamEnrollmentsModule } from './exams/exam-enrollments/exam-enrollments.module';
import { ExamGradesModule } from './exams/exam-grades/exam-grades.module';
import { ExpensesModule } from './financials/expenses/expenses.module';
import { GroupTransactionsModule } from './financials/group-transactions/group-transactions.module';
import { StudentTransactionsModule } from './financials/student-transactions/student-transactions.module';
import { TeacherTransactionsModule } from './financials/teacher-transactions/teacher-transactions.module';
import { DashboardModule } from './dashboard/dashboard.module';
import { AttendanceAbsenceModule } from './reports/attendance-absence/attendance-absence.module';
import { CenterExpensesModule } from './reports/center-expenses/center-expenses.module';
import { DailyFollowUpReportModule } from './reports/daily-follow-up/daily-follow-up.module';
import { FullReportModule } from './reports/full-report/full-report.module';
import { SchedulesReportModule } from './reports/schedules/schedules.module';
import { StatisticsReportModule } from './reports/statistics/statistics.module';
import { StudentsGradesModule } from './reports/students-grades/students-grades.module';
import { StudentsPaymentsModule } from './reports/students-payments/students-payments.module';
import { TeachersPaymentsReportModule } from './reports/teachers-payments-report/teachers-payments-report.module';
import { TrackFinancialsModule } from './reports/track-financials/track-financials.module';
import { PeopleDirectoryReportsModule } from './reports/people-directory/people-directory.module';
import { SheetsModule } from './sheets/sheets.module';
import { PortalModule } from './portal/portal.module';
import { NotificationsModule } from './integrations/notifications/notifications.module';
import { OperationalAuditModule } from './operational-audit/operational-audit.module';
import { PublicStorageModule } from './storage/public-storage.module';
import { FileManagerModule } from './integrations/file-manager/file-manager.module';
import { RealtimeNotificationsModule } from './integrations/realtime-notifications/realtime-notifications.module';
import { PdfDocumentModule } from './pdf/pdf-document.module';

loadEnv({ path: resolve(process.cwd(), '../../.env'), override: false, quiet: true });
loadEnv({ path: resolve(process.cwd(), '.env'), override: false, quiet: true });

const databaseEnabled = process.env.NEST_DB_ENABLED === 'true';
const authorizationEnabled = databaseEnabled && process.env.NEST_RUNTIME_AUTHORIZATION_ENABLED === 'true';
const settingsEnabled = authorizationEnabled && process.env.NEST_RUNTIME_SETTINGS_ENABLED === 'true';
const peopleEnabled = authorizationEnabled && process.env.NEST_RUNTIME_PEOPLE_ENABLED === 'true';
const groupsEnabled = authorizationEnabled && process.env.NEST_RUNTIME_GROUPS_ENABLED === 'true';
const examsEnabled = authorizationEnabled && process.env.NEST_RUNTIME_EXAMS_ENABLED === 'true';
const financialsEnabled = authorizationEnabled && process.env.NEST_RUNTIME_FINANCIALS_ENABLED === 'true';
const reportsEnabled = authorizationEnabled && process.env.NEST_RUNTIME_REPORTS_ENABLED === 'true';
const integrationsEnabled = authorizationEnabled && process.env.NEST_RUNTIME_INTEGRATIONS_ENABLED === 'true';
const fileManagerEnabled = integrationsEnabled && process.env.NEST_RUNTIME_FILE_MANAGER_ENABLED === 'true';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['../../.env', '.env'],
      validate: validateEnvironment,
    }),
    DatabaseModule.register(databaseEnabled),
    AuthModule.register(databaseEnabled),
    AuthorizationModule.register(authorizationEnabled),
    PublicStorageModule,
    PdfDocumentModule,
    RealtimeNotificationsModule.register(),
    OperationalAuditModule.register(databaseEnabled),
    DepartmentsModule.register(settingsEnabled),
    TypesModule.register(settingsEnabled),
    AcademicYearsModule.register(settingsEnabled),
    StudyClassesModule.register(settingsEnabled),
    SubjectsModule.register(settingsEnabled),
    ClassroomsModule.register(settingsEnabled),
    BehaviorsModule.register(settingsEnabled),
    HomeworkStatusesModule.register(settingsEnabled),
    PaymentStatusesModule.register(settingsEnabled),
    ExpenseTypesModule.register(settingsEnabled),
    GradesModule.register(settingsEnabled),
    DailyStudiesModule.register(settingsEnabled),
    SubjectGradesModule.register(settingsEnabled),
    TotalGradesModule.register(settingsEnabled),
    LanguagesModule.register(settingsEnabled),
    GeneralSettingsModule.register(settingsEnabled),
    TeachersModule.register(peopleEnabled),
    StudentsModule.register(peopleEnabled),
    AdminsModule.register(peopleEnabled),
    GroupsModule.register(groupsEnabled),
    StudentGroupsModule.register(groupsEnabled),
    GroupSchedulesModule.register(groupsEnabled),
    GroupSessionsModule.register(groupsEnabled),
    ExamEnrollmentsModule.register(examsEnabled),
    ExamGradesModule.register(examsEnabled),
    StudentTransactionsModule.register(financialsEnabled),
    TeacherTransactionsModule.register(financialsEnabled),
    GroupTransactionsModule.register(financialsEnabled),
    ExpensesModule.register(financialsEnabled),
    DashboardModule.register(reportsEnabled),
    TrackFinancialsModule.register(reportsEnabled),
    StudentsPaymentsModule.register(reportsEnabled),
    CenterExpensesModule.register(reportsEnabled),
    TeachersPaymentsReportModule.register(reportsEnabled),
    StatisticsReportModule.register(reportsEnabled),
    AttendanceAbsenceModule.register(reportsEnabled),
    StudentsGradesModule.register(reportsEnabled),
    DailyFollowUpReportModule.register(reportsEnabled),
    SchedulesReportModule.register(reportsEnabled),
    FullReportModule.register(reportsEnabled),
    PeopleDirectoryReportsModule.register(reportsEnabled),
    SheetsModule.register(reportsEnabled),
    PortalModule.register(peopleEnabled),
    NotificationsModule.register(integrationsEnabled),
    FileManagerModule.register(fileManagerEnabled),
    HealthModule,
  ],
  providers: [StructuredLogger],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void { consumer.apply(RequestIdMiddleware).forRoutes('{*path}'); }
}
