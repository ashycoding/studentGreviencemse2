import { Suspense, lazy } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { PageLoader } from './components/Skeletons';
import { ROLES, getHomeRouteForRole } from './utils/constants';

import Landing from './pages/Landing';
import Login from './pages/Login';
import Register from './pages/Register';
import NotFound from './pages/NotFound';

const StudentDashboard = lazy(() => import('./pages/StudentDashboard'));
const SubmitGrievance = lazy(() => import('./pages/SubmitGrievance'));
const OfficerDashboard = lazy(() => import('./pages/OfficerDashboard'));
const AdminDashboard = lazy(() => import('./pages/AdminDashboard'));
const AdminAnalytics = lazy(() => import('./pages/AdminAnalytics'));
const ManageUsers = lazy(() => import('./pages/ManageUsers'));
const ManageDepartments = lazy(() => import('./pages/ManageDepartments'));
const GrievanceListPage = lazy(() => import('./pages/GrievanceListPage'));
const GrievanceDetail = lazy(() => import('./pages/GrievanceDetail'));
const Profile = lazy(() => import('./pages/Profile'));

const ProtectedRoute = ({ children }) => {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <PageLoader label="Verifying session..." />;
  if (!user) return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  return children;
};

const RoleRoute = ({ allowedRoles, children }) => {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <PageLoader label="Verifying access..." />;
  if (!user) return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  if (!allowedRoles.includes(user.role)) {
    return <Navigate to={getHomeRouteForRole(user.role)} replace />;
  }
  return children;
};

const PublicOnlyRoute = ({ children }) => {
  const { user, loading } = useAuth();
  if (loading) return <PageLoader label="Loading..." />;
  if (user) return <Navigate to={getHomeRouteForRole(user.role)} replace />;
  return children;
};

const DashboardRedirect = () => {
  const { user, loading } = useAuth();
  if (loading) return <PageLoader label="Loading workspace..." />;
  if (!user) return <Navigate to="/login" replace />;
  return <Navigate to={getHomeRouteForRole(user.role)} replace />;
};

function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <ToastProvider>
          <Router>
            <Suspense fallback={<PageLoader label="Loading page..." />}>
              <Routes>
                {/* Public Routes */}
                <Route path="/" element={<Landing />} />
                <Route path="/login" element={<PublicOnlyRoute><Login /></PublicOnlyRoute>} />
                <Route path="/register" element={<PublicOnlyRoute><Register /></PublicOnlyRoute>} />
                <Route path="/dashboard" element={<DashboardRedirect />} />

                {/* Student Routes */}
                <Route
                  path="/student/dashboard"
                  element={<RoleRoute allowedRoles={[ROLES.STUDENT]}><StudentDashboard /></RoleRoute>}
                />
                <Route
                  path="/student/submit"
                  element={<RoleRoute allowedRoles={[ROLES.STUDENT]}><SubmitGrievance /></RoleRoute>}
                />
                <Route
                  path="/student/grievances"
                  element={
                    <RoleRoute allowedRoles={[ROLES.STUDENT]}>
                      <GrievanceListPage
                        title="My Grievances"
                        subtitle="Search, filter, and track every grievance you have submitted."
                      />
                    </RoleRoute>
                  }
                />
                <Route
                  path="/student/grievances/:id"
                  element={<RoleRoute allowedRoles={[ROLES.STUDENT]}><GrievanceDetail /></RoleRoute>}
                />

                {/* Department Officer Routes */}
                <Route
                  path="/officer/dashboard"
                  element={<RoleRoute allowedRoles={[ROLES.DEPARTMENT_OFFICER]}><OfficerDashboard /></RoleRoute>}
                />
                <Route
                  path="/officer/grievances"
                  element={
                    <RoleRoute allowedRoles={[ROLES.DEPARTMENT_OFFICER]}>
                      <GrievanceListPage
                        title="Assigned Grievances"
                        subtitle="Manage grievances assigned to you or routed to your department."
                      />
                    </RoleRoute>
                  }
                />
                <Route
                  path="/officer/grievances/:id"
                  element={<RoleRoute allowedRoles={[ROLES.DEPARTMENT_OFFICER]}><GrievanceDetail /></RoleRoute>}
                />

                {/* Admin Routes */}
                <Route
                  path="/admin/dashboard"
                  element={<RoleRoute allowedRoles={[ROLES.ADMIN]}><AdminDashboard /></RoleRoute>}
                />
                <Route
                  path="/admin/grievances"
                  element={
                    <RoleRoute allowedRoles={[ROLES.ADMIN]}>
                      <GrievanceListPage
                        title="All Grievances"
                        subtitle="Oversee, filter, assign, and audit grievances across all departments."
                      />
                    </RoleRoute>
                  }
                />
                <Route
                  path="/admin/grievances/:id"
                  element={<RoleRoute allowedRoles={[ROLES.ADMIN]}><GrievanceDetail /></RoleRoute>}
                />
                <Route
                  path="/admin/students"
                  element={<RoleRoute allowedRoles={[ROLES.ADMIN]}><ManageUsers key="students" roleFilter={ROLES.STUDENT} /></RoleRoute>}
                />
                <Route
                  path="/admin/officers"
                  element={<RoleRoute allowedRoles={[ROLES.ADMIN]}><ManageUsers key="officers" roleFilter={ROLES.DEPARTMENT_OFFICER} /></RoleRoute>}
                />
                <Route
                  path="/admin/departments"
                  element={<RoleRoute allowedRoles={[ROLES.ADMIN]}><ManageDepartments /></RoleRoute>}
                />
                <Route
                  path="/admin/analytics"
                  element={<RoleRoute allowedRoles={[ROLES.ADMIN]}><AdminAnalytics /></RoleRoute>}
                />

                {/* Shared Authenticated Routes */}
                <Route path="/profile" element={<ProtectedRoute><Profile /></ProtectedRoute>} />

                {/* 404 */}
                <Route path="*" element={<NotFound />} />
              </Routes>
            </Suspense>
          </Router>
        </ToastProvider>
      </AuthProvider>
    </ErrorBoundary>
  );
}

export default App;
