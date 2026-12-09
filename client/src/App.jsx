import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { AppLayout } from './layouts/AppLayout';
import { NotFoundPage, ProtectedRoute, RoleRoute } from './app/Guards';
import { HomePage } from './pages/HomePage';
import { LoginPage } from './pages/auth/LoginPage';
import { DashboardPage } from './pages/dashboard/DashboardPage';
import { PatientsPage } from './pages/patients/PatientsPage';
import { PatientProfilePage } from './pages/patients/PatientProfilePage';
import { DoctorsPage } from './pages/doctors/DoctorsPage';
import { AppointmentsPage } from './pages/appointments/AppointmentsPage';
import { ConsultationPage } from './pages/medical-records/ConsultationPage';
import { LaboratoryPage } from './pages/laboratory/LaboratoryPage';
import { ReportsPage } from './pages/reports/ReportsPage';
import { AuditLogsPage } from './pages/audit-logs/AuditLogsPage';
import { SettingsPage } from './pages/settings/SettingsPage';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <ToastProvider>
          <BrowserRouter>
            <Routes>
              <Route path="/login" element={<LoginPage />} />
              <Route path="/" element={<HomePage />} />

              <Route
                element={
                  <ProtectedRoute>
                    <AppLayout />
                  </ProtectedRoute>
                }
              >
                <Route
                  path="/dashboard"
                  element={
                    <RoleRoute roles={['ADMIN']}>
                      <DashboardPage />
                    </RoleRoute>
                  }
                />
                <Route
                  path="/patients"
                  element={
                    <RoleRoute roles={['ADMIN', 'RECEPTIONIST', 'DOCTOR', 'LAB_TECH']}>
                      <PatientsPage />
                    </RoleRoute>
                  }
                />
                <Route
                  path="/patients/:id"
                  element={
                    <RoleRoute roles={['ADMIN', 'RECEPTIONIST', 'DOCTOR', 'LAB_TECH']}>
                      <PatientProfilePage />
                    </RoleRoute>
                  }
                />
                <Route
                  path="/doctors"
                  element={
                    <RoleRoute roles={['ADMIN', 'RECEPTIONIST', 'DOCTOR']}>
                      <DoctorsPage />
                    </RoleRoute>
                  }
                />
                <Route
                  path="/appointments"
                  element={
                    <RoleRoute roles={['ADMIN', 'RECEPTIONIST', 'DOCTOR']}>
                      <AppointmentsPage />
                    </RoleRoute>
                  }
                />
                <Route
                  path="/consultation/:recordId"
                  element={
                    <RoleRoute roles={['DOCTOR']}>
                      <ConsultationPage />
                    </RoleRoute>
                  }
                />
                <Route
                  path="/laboratory"
                  element={
                    <RoleRoute roles={['DOCTOR', 'LAB_TECH']}>
                      <LaboratoryPage />
                    </RoleRoute>
                  }
                />
                <Route
                  path="/reports"
                  element={
                    <RoleRoute roles={['ADMIN']}>
                      <ReportsPage />
                    </RoleRoute>
                  }
                />
                <Route
                  path="/audit-logs"
                  element={
                    <RoleRoute roles={['ADMIN']}>
                      <AuditLogsPage />
                    </RoleRoute>
                  }
                />
                <Route path="/settings" element={<SettingsPage />} />
                <Route path="*" element={<NotFoundPage />} />
              </Route>
            </Routes>
          </BrowserRouter>
        </ToastProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
}

export default App;
