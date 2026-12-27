import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppProvider } from './context/AppContext';
import { AuthProvider } from './context/AuthContext';
import { ToastProvider } from './components/ui/Toast';
import ProtectedRoute from './components/ProtectedRoute';
import MainLayout from './layouts/MainLayout';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import DashboardPage from './pages/DashboardPage';
import EnquiriesPage from './pages/EnquiriesPage';
import LearnersPage from './pages/LearnersPage';
import LearnerDetailPage from './pages/LearnerDetailPage';
import CoursesPage from './pages/CoursesPage';
import InstructorsPage from './pages/InstructorsPage';
import VehiclesPage from './pages/VehiclesPage';
import SchedulePage from './pages/SchedulePage';
import ProgressPage from './pages/ProgressPage';
import TheoryTestPage from './pages/TheoryTestPage';
import LicencesPage from './pages/LicencesPage';
import FinancePage from './pages/FinancePage';
import FleetPage from './pages/FleetPage';
import AnalyticsPage from './pages/AnalyticsPage';
import SystemStatusPage from './pages/SystemStatusPage';
import UnauthorizedPage from './pages/UnauthorizedPage';
import NotFoundPage from './pages/NotFoundPage';

const withLayout = (element, allowedRoles = null) => (
  <ProtectedRoute allowedRoles={allowedRoles}>
    <MainLayout>{element}</MainLayout>
  </ProtectedRoute>
);

export default function App() {
  return (
    <AppProvider>
      <AuthProvider>
        <ToastProvider>
          <BrowserRouter>
          <Routes>
            {/* Public auth routes */}
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/unauthorized" element={<UnauthorizedPage />} />
            <Route
              path="/parent/:shareToken"
              element={
                <MainLayout>
                  <ProgressPage parentMode />
                </MainLayout>
              }
            />

            {/* Protected routes */}
            <Route path="/dashboard" element={withLayout(<DashboardPage />)} />
            <Route path="/schedule" element={withLayout(<SchedulePage />)} />
            <Route path="/courses" element={withLayout(<CoursesPage />)} />
            <Route path="/enquiries" element={withLayout(<EnquiriesPage />, ['ADMIN', 'STAFF'])} />
            <Route path="/learners" element={withLayout(<LearnersPage />, ['ADMIN', 'STAFF'])} />
            <Route
              path="/instructors"
              element={withLayout(<InstructorsPage />, ['ADMIN', 'STAFF'])}
            />
            <Route path="/vehicles" element={withLayout(<VehiclesPage />, ['ADMIN', 'STAFF'])} />
            <Route
              path="/learners/:id"
              element={withLayout(<LearnerDetailPage />, ['ADMIN', 'STAFF', 'LEARNER'])}
            />
            <Route
              path="/progress"
              element={withLayout(<ProgressPage selfMode />, ['LEARNER'])}
            />
            <Route
              path="/progress/:learnerId"
              element={withLayout(<ProgressPage />, ['ADMIN', 'STAFF', 'INSTRUCTOR', 'LEARNER'])}
            />
            <Route path="/theory" element={withLayout(<TheoryTestPage />, ['LEARNER'])} />
            <Route
              path="/licences"
              element={withLayout(<LicencesPage />, ['ADMIN', 'STAFF', 'LEARNER'])}
            />
            <Route
              path="/finance"
              element={withLayout(<FinancePage />, ['ADMIN', 'STAFF', 'LEARNER'])}
            />
            <Route
              path="/fleet"
              element={withLayout(<FleetPage />, ['ADMIN', 'STAFF', 'INSTRUCTOR'])}
            />
            <Route path="/analytics" element={withLayout(<AnalyticsPage />, ['ADMIN'])} />
            <Route
              path="/profile"
              element={withLayout(<LearnerDetailPage selfMode />, ['LEARNER'])}
            />

            {/* Ops health monitor */}
            <Route
              path="/status"
              element={
                <MainLayout>
                  <SystemStatusPage />
                </MainLayout>
              }
            />

            <Route path="/" element={<Navigate to="/dashboard" replace />} />
            <Route
              path="*"
              element={
                <MainLayout>
                  <NotFoundPage />
                </MainLayout>
              }
            />
          </Routes>
        </BrowserRouter>
        </ToastProvider>
      </AuthProvider>
    </AppProvider>
  );
}
