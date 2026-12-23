import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { ToastProvider } from './context/ToastContext';
import { WorkspaceProvider } from './context/WorkspaceContext';
import { ProtectedRoute } from './components/layout/ProtectedRoute';

import { LandingPage } from './pages/LandingPage';
import { LoginPage } from './pages/auth/LoginPage';
import { SignupPage } from './pages/auth/SignupPage';
import { ResetPasswordPage } from './pages/auth/ResetPasswordPage';
import { VerifyEmailPage } from './pages/auth/VerifyEmailPage';
import { OnboardingPage } from './pages/onboarding/OnboardingPage';

import { WorkspaceHomePage } from './pages/workspace/WorkspaceHomePage';
import { LearningSpacesPage } from './pages/workspace/LearningSpacesPage';
import { LearningSpaceDetailPage } from './pages/workspace/LearningSpaceDetailPage';
import { ExplorePage } from './pages/workspace/ExplorePage';
import { ProgressPage } from './pages/workspace/ProgressPage';
import { ProfilePage } from './pages/workspace/ProfilePage';
import { SettingsPage } from './pages/workspace/SettingsPage';
import { HelpSupportPage } from './pages/workspace/HelpSupportPage';

export function App() {
  return (
    <ThemeProvider>
      <ToastProvider>
        <AuthProvider>
          <WorkspaceProvider>
            <BrowserRouter>
              <Routes>
                {/* Public editorial marketing site */}
                <Route path="/" element={<LandingPage />} />

                {/* Authentication & onboarding */}
                <Route path="/login" element={<LoginPage />} />
                <Route path="/signup" element={<SignupPage />} />
                <Route path="/reset-password" element={<ResetPasswordPage />} />
                <Route path="/verify-email" element={<VerifyEmailPage />} />
                <Route path="/onboarding" element={<OnboardingPage />} />

                {/* Authenticated application workspace */}
                <Route
                  path="/app"
                  element={
                    <ProtectedRoute>
                      <WorkspaceHomePage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/app/learning-spaces"
                  element={
                    <ProtectedRoute>
                      <LearningSpacesPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/app/learning-spaces/:id"
                  element={
                    <ProtectedRoute>
                      <LearningSpaceDetailPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/app/explore"
                  element={
                    <ProtectedRoute>
                      <ExplorePage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/app/progress"
                  element={
                    <ProtectedRoute>
                      <ProgressPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/app/profile"
                  element={
                    <ProtectedRoute>
                      <ProfilePage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/app/settings"
                  element={
                    <ProtectedRoute>
                      <SettingsPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/app/help"
                  element={
                    <ProtectedRoute>
                      <HelpSupportPage />
                    </ProtectedRoute>
                  }
                />

                {/* Fallback */}
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </BrowserRouter>
          </WorkspaceProvider>
        </AuthProvider>
      </ToastProvider>
    </ThemeProvider>
  );
}

export default App;
