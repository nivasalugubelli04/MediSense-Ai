import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { ToastProvider } from './context/ToastContext';
import { AuthProvider, useAuth } from './context/AuthContext';
import Navbar from './components/Navbar';
import Toast from './components/Toast';
import DonorAlertPopup from './components/DonorAlertPopup';

import LandingPage from './pages/LandingPage';
import LoginPage from './pages/LoginPage';
import SignupPage from './pages/SignupPage';
import ProfileSetupPage from './pages/ProfileSetupPage';
import SosPage from './pages/SosPage';
import BloodPage from './pages/BloodPage';
import ChatPage from './pages/ChatPage';
import ProfilePage from './pages/ProfilePage';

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
  const { loading } = useAuth();

  if (loading) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, color: 'var(--pd)' }}>
        Loading Medi-Sense AI…
      </div>
    );
  }

  return (
    <Routes>
      {/* Open main interface directly on launch; swap "/" to <LandingPage /> if you want the welcome page as entry in the future */}
      <Route path="/" element={<AppLayout><SosPage /></AppLayout>} />
      <Route path="/home" element={<AppLayout><LandingPage /></AppLayout>} />
      <Route path="/landing" element={<AppLayout><LandingPage /></AppLayout>} />
      <Route path="/welcome" element={<AppLayout><LandingPage /></AppLayout>} />
      <Route path="/sos" element={<AppLayout><SosPage /></AppLayout>} />
      <Route path="/blood" element={<AppLayout><BloodPage /></AppLayout>} />
      <Route path="/chat" element={<AppLayout><ChatPage /></AppLayout>} />
      <Route path="/profile" element={<AppLayout><ProfilePage /></AppLayout>} />
      <Route path="/profile-setup" element={<AppLayout><ProfileSetupPage /></AppLayout>} />
      <Route path="/signup" element={<AppLayout><SignupPage /></AppLayout>} />
      <Route path="/login" element={<AppLayout><LoginPage /></AppLayout>} />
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
