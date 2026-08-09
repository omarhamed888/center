import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './auth/AuthContext';
import { RequireAuth } from './auth/RequireAuth';
import { RequireCell } from './auth/RequireCell';
import { AdminShell } from './layout/AdminShell';
import { modules, type AppModule } from './modules/catalog';
import { LoginPage } from './pages/LoginPage';
import { HomePage } from './pages/HomePage';
import { PortalHomePage } from './pages/portals/PortalHomePage';
import { JobTitlesPage } from './pages/authorization/JobTitlesPage';
import { RolesPage } from './pages/authorization/RolesPage';
import { PrincipalsPage } from './pages/authorization/PrincipalsPage';
import { AuditPage } from './pages/authorization/AuditPage';
import { AuthorizationCommandsPage } from './pages/authorization/CommandsPage';
import { PeoplePage } from './pages/people/PeoplePage';
import { LanguagesPage } from './pages/settings/LanguagesPage';
import { SettingsHubPage } from './pages/settings/SettingsHubPage';
import { SmtpSettingsPage, FirebaseSettingsPage } from './pages/settings/SmtpFirebasePages';
import {
  SubjectsPage,
  TotalGradesPage,
  SubjectGradesPage,
} from './pages/settings/DomainSettingsPages';
import { CrudResourcePage } from './pages/crud/CrudResourcePage';
import { ReportPage } from './pages/reports/ReportPage';
import { NotificationsPage } from './pages/integrations/NotificationsPage';
import { FileManagerPage } from './pages/integrations/FileManagerPage';
import { GroupsPage } from './pages/affairs/GroupsPage';
import { GroupSchedulesPage } from './pages/affairs/GroupSchedulesPage';
import { StudentGroupsPage } from './pages/affairs/StudentGroupsPage';
import { GroupSessionsPage } from './pages/affairs/GroupSessionsPage';
import { GroupSessionDetailPage } from './pages/affairs/GroupSessionDetailPage';
import { ExamEnrollmentPage } from './pages/affairs/ExamEnrollmentPage';
import { ExamGradesPage } from './pages/affairs/ExamGradesPage';
import { ExpensesPage } from './pages/financial/ExpensesPage';
import { GroupTransactionsPage } from './pages/financial/GroupTransactionsPage';
import { StudentTransactionsPage } from './pages/financial/StudentTransactionsPage';
import { TeacherTransactionsPage } from './pages/financial/TeacherTransactionsPage';
import { SheetsPage } from './pages/sheets/SheetsPage';
import { ConfirmDialogHost } from './components/ConfirmDialog';

function renderModule(mod: AppModule) {
  if (mod.kind === 'crud') return <CrudResourcePage module={mod} />;
  if (mod.kind === 'report') return <ReportPage module={mod} />;

  switch (mod.path) {
    case '/settings':
      return <SettingsHubPage />;
    case '/users/roles':
    case '/authorization/roles':
      return <RolesPage />;
    case '/users/admins':
      return <PeoplePage kind="admins" />;
    case '/users/teachers':
      return <PeoplePage kind="teachers" />;
    case '/users/students':
      return <PeoplePage kind="students" />;
    case '/settings/languages':
      return <LanguagesPage />;
    case '/settings/smtp':
      return <SmtpSettingsPage />;
    case '/settings/firebase':
      return <FirebaseSettingsPage />;
    case '/settings/file-manager':
      return <FileManagerPage />;
    case '/settings/subjects':
      return <SubjectsPage />;
    case '/settings/total-grades':
      return <TotalGradesPage />;
    case '/settings/subject-grades':
      return <SubjectGradesPage />;
    case '/student-affairs/groups':
      return <GroupsPage />;
    case '/student-affairs/group-schedules':
      return <GroupSchedulesPage />;
    case '/student-affairs/student-groups':
      return <StudentGroupsPage />;
    case '/student-affairs/group-sessions':
      return <GroupSessionsPage />;
    case '/student-affairs/exam-enrollment':
      return <ExamEnrollmentPage />;
    case '/student-affairs/exam-grade':
      return <ExamGradesPage />;
    case '/financial/expenses':
      return <ExpensesPage />;
    case '/financial/group-transactions':
      return <GroupTransactionsPage />;
    case '/financial/student-transactions':
      return <StudentTransactionsPage />;
    case '/financial/teacher-group-transactions':
      return <TeacherTransactionsPage />;
    case '/sheets/transaction':
      return <SheetsPage kind="transaction" />;
    case '/sheets/exam-grades':
      return <SheetsPage kind="exam-grades" />;
    case '/sheets/attendance':
      return <SheetsPage kind="attendance" />;
    case '/sheets/students':
      return <SheetsPage kind="students" />;
    case '/sheets/late-dues':
      return <SheetsPage kind="late-dues" />;
    case '/sheets/students-codes':
      return <SheetsPage kind="students-codes" />;
    case '/authorization/job-titles':
      return <JobTitlesPage />;
    case '/authorization/principals':
      return <PrincipalsPage />;
    case '/authorization/audit':
      return <AuditPage />;
    case '/authorization/commands':
      return <AuthorizationCommandsPage />;
    case '/integrations/notifications':
      return <NotificationsPage />;
    default:
      return <Navigate to="/" replace />;
  }
}

export default function App() {
  return (
    <AuthProvider>
      <ConfirmDialogHost />
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route
            path="/portal/teacher"
            element={
              <RequireAuth>
                <PortalHomePage kind="teacher" />
              </RequireAuth>
            }
          />
          <Route
            path="/portal/student"
            element={
              <RequireAuth>
                <PortalHomePage kind="student" />
              </RequireAuth>
            }
          />
          <Route
            path="/"
            element={
              <RequireAuth>
                <AdminShell />
              </RequireAuth>
            }
          >
            <Route
              index
              element={
                <RequireCell>
                  <HomePage />
                </RequireCell>
              }
            />
            <Route
              path="student-affairs/group-sessions/:id"
              element={
                <RequireCell>
                  <GroupSessionDetailPage />
                </RequireCell>
              }
            />
            {modules
              .filter((m) => m.path !== '/')
              .map((mod) => (
                <Route
                  key={mod.path}
                  path={mod.path.replace(/^\//, '')}
                  element={<RequireCell>{renderModule(mod)}</RequireCell>}
                />
              ))}
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
