import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './auth/AuthContext';
import { RequireAuth } from './auth/RequireAuth';
import { AdminShell } from './layout/AdminShell';
import { LoginPage } from './pages/LoginPage';
import { HomePage } from './pages/HomePage';
import { JobTitlesPage } from './pages/authorization/JobTitlesPage';
import { RolesPage } from './pages/authorization/RolesPage';
import { PrincipalsPage } from './pages/authorization/PrincipalsPage';
import { AuditPage } from './pages/authorization/AuditPage';
import { AdminsPage } from './pages/people/AdminsPage';
import { TeachersPage } from './pages/people/TeachersPage';
import { StudentsPage } from './pages/people/StudentsPage';
import { DepartmentsPage } from './pages/settings/DepartmentsPage';

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route
            path="/"
            element={
              <RequireAuth>
                <AdminShell />
              </RequireAuth>
            }
          >
            <Route index element={<HomePage />} />
            <Route path="authorization/job-titles" element={<JobTitlesPage />} />
            <Route path="authorization/roles" element={<RolesPage />} />
            <Route path="authorization/principals" element={<PrincipalsPage />} />
            <Route path="authorization/audit" element={<AuditPage />} />
            <Route path="people/admins" element={<AdminsPage />} />
            <Route path="people/teachers" element={<TeachersPage />} />
            <Route path="people/students" element={<StudentsPage />} />
            <Route path="settings/departments" element={<DepartmentsPage />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
