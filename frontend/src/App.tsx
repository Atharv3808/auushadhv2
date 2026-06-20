import { useEffect, useState } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from 'react-hot-toast';
import { useAuthStore } from './store/authStore';
import api from './services/api';
import Login from './pages/Login';
import Register from './pages/Register';
import VerifyEmail from './pages/VerifyEmail';
import ForgotPassword from './pages/ForgotPassword';
import ResetPassword from './pages/ResetPassword';
import Dashboard from './pages/Dashboard';
import Patients from './pages/Patients';
import Prescriptions from './pages/Prescriptions';
import PrescriptionBuilder from './pages/PrescriptionBuilder';
import AdminDashboard from './pages/AdminDashboard';
import AdminApprovals from './pages/AdminApprovals';
import MedicineAdmin from './pages/MedicineAdmin';
import ClinicProfile from './pages/ClinicProfile';
import VerifyPrescription from './pages/VerifyPrescription';
import Templates from './pages/Templates';
import AccountSettings from './pages/AccountSettings';
import AdminAuditLog from './pages/AdminAuditLog';
import Layout from './components/Layout';
import ErrorBoundary from './components/ErrorBoundary';
import InstallPrompt from './components/InstallPrompt';
import PrivacyPolicy from './pages/PrivacyPolicy';

const queryClient = new QueryClient();

const ProtectedRoute = ({ children }: { children: React.ReactNode }) => {
  const { isAuthenticated, user } = useAuthStore();
  const [ready, setReady] = useState(!!user);

  useEffect(() => {
    if (isAuthenticated && !user) {
      api.get('/auth/me/')
        .then(res => useAuthStore.getState().setUser(res.data))
        .finally(() => setReady(true));
    } else {
      setReady(true);
    }
  }, [isAuthenticated, user]);

  if (!isAuthenticated) return <Navigate to="/login" />;
  if (!ready) return <div className="text-center py-12">Loading...</div>;
  return <>{children}</>;
};

const RoleHome = () => {
  const { user } = useAuthStore();
  return <Navigate to={user?.role === 'ADMIN' ? '/admin/dashboard' : '/dashboard'} />;
};

const AdminRoute = ({ children }: { children: React.ReactNode }) => {
  const { user } = useAuthStore();
  return user?.role === 'ADMIN' ? <>{children}</> : <Navigate to="/dashboard" />;
};

const DoctorRoute = ({ children }: { children: React.ReactNode }) => {
  const { user } = useAuthStore();
  return user?.role === 'DOCTOR' ? <>{children}</> : <Navigate to="/admin/dashboard" />;
};

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <Router>
        <Toaster position="top-right" />
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/verify-email/:token" element={<VerifyEmail />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
          <Route path="/reset-password/:token" element={<ResetPassword />} />
          <Route path="/verify/:prescriptionNumber" element={<VerifyPrescription />} />
          <Route path="/privacy" element={<PrivacyPolicy />} />
          <Route path="/" element={<ProtectedRoute><Layout /></ProtectedRoute>}>
            <Route index element={<RoleHome />} />
            <Route path="dashboard" element={<DoctorRoute><ErrorBoundary><Dashboard /></ErrorBoundary></DoctorRoute>} />
            <Route path="patients" element={<DoctorRoute><ErrorBoundary><Patients /></ErrorBoundary></DoctorRoute>} />
            <Route path="clinic-profile" element={<DoctorRoute><ErrorBoundary><ClinicProfile /></ErrorBoundary></DoctorRoute>} />
            <Route path="prescriptions" element={<DoctorRoute><ErrorBoundary><Prescriptions /></ErrorBoundary></DoctorRoute>} />
            <Route path="prescriptions/new" element={<DoctorRoute><ErrorBoundary><PrescriptionBuilder /></ErrorBoundary></DoctorRoute>} />
            <Route path="prescriptions/:id" element={<DoctorRoute><ErrorBoundary><PrescriptionBuilder /></ErrorBoundary></DoctorRoute>} />
            <Route path="templates" element={<DoctorRoute><ErrorBoundary><Templates /></ErrorBoundary></DoctorRoute>} />
            <Route path="account" element={<DoctorRoute><ErrorBoundary><AccountSettings /></ErrorBoundary></DoctorRoute>} />
            <Route path="admin/dashboard" element={<AdminRoute><ErrorBoundary><AdminDashboard /></ErrorBoundary></AdminRoute>} />
            <Route path="admin/audit-log" element={<AdminRoute><ErrorBoundary><AdminAuditLog /></ErrorBoundary></AdminRoute>} />
            <Route path="admin/approvals" element={<AdminRoute><ErrorBoundary><AdminApprovals /></ErrorBoundary></AdminRoute>} />
            <Route path="admin/medicines" element={<AdminRoute><ErrorBoundary><MedicineAdmin /></ErrorBoundary></AdminRoute>} />
          </Route>
        </Routes>
        <InstallPrompt />
      </Router>
    </QueryClientProvider>
  );
}

export default App;
