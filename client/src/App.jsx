import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { ToastProvider } from './context/ToastContext';
import { AuthProvider, useAuth } from './context/AuthContext';
import Navbar from './components/Navbar';
import Toast from './components/Toast';
import DonorAlertPopup from './components/DonorAlertPopup';

import LandingPage from './pages/LandingPage';
import SignupPage from './pages/SignupPage';
import LoginPage from './pages/LoginPage';
import ProfileSetupPage from './pages/ProfileSetupPage';
import SosPage from './pages/SosPage';
import BloodPage from './pages/BloodPage';
import ChatPage from './pages/ChatPage';
import ProfilePage from './pages/ProfilePage';

function RequireAuth({ children }) {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700 }}>
        Loading Medi-Sense AI…
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;
  return children;
}

function AppLayout({ children }) {
  return (
    <>
      <Navbar />
      <main className="app-main">{children}</main>
      <DonorAlertPopup />
    </>
  );
}

function AppRoutes() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700 }}>
        Loading Medi-Sense AI…
      </div>
    );
  }

  return (
    <Routes>
      <Route path="/" element={user ? <Navigate to="/sos" replace /> : <LandingPage />} />
      <Route path="/signup" element={user ? <Navigate to="/sos" replace /> : <SignupPage />} />
      <Route path="/login" element={user ? <Navigate to="/sos" replace /> : <LoginPage />} />

      <Route path="/profile-setup" element={
        <RequireAuth>
          <AppLayout><ProfileSetupPage /></AppLayout>
        </RequireAuth>
      } />
      <Route path="/sos" element={
        <RequireAuth>
          <AppLayout><SosPage /></AppLayout>
        </RequireAuth>
      } />
      <Route path="/blood" element={
        <RequireAuth>
          <AppLayout><BloodPage /></AppLayout>
        </RequireAuth>
      } />
      <Route path="/chat" element={
        <RequireAuth>
          <AppLayout><ChatPage /></AppLayout>
        </RequireAuth>
      } />
      <Route path="/profile" element={
        <RequireAuth>
          <AppLayout><ProfilePage /></AppLayout>
        </RequireAuth>
      } />

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <AuthProvider>
          <AppRoutes />
          <Toast />
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  );
}
