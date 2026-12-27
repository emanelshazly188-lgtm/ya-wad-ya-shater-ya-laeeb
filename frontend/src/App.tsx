import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { CompanionProvider } from './context/CompanionContext';
import { NavigationShell } from './components/NavigationShell';
import { CompanionWidget } from './components/CompanionWidget';
import { SplashWelcomePage } from './pages/SplashWelcomePage';
import { AuthPage } from './pages/AuthPage';
import { StudentOnboardingPage } from './pages/StudentOnboardingPage';
import { TeacherOnboardingPage } from './pages/TeacherOnboardingPage';
import { ParentOnboardingPage } from './pages/ParentOnboardingPage';
import { StudentHomePage } from './pages/StudentHomePage';
import { StudentSubjectHubPage } from './pages/StudentSubjectHubPage';
import { LessonWorkspacePage } from './pages/LessonWorkspacePage';
import { AvatarStudioPage } from './pages/AvatarStudioPage';
import { TeacherDashboardPage } from './pages/TeacherDashboardPage';
import { ParentDashboardPage } from './pages/ParentDashboardPage';
import { AdminAiSettingsPage } from './pages/AdminAiSettingsPage';
import { SettingsPage } from './pages/SettingsPage';
import type { UserRole } from './types';

function ProtectedRoute({ roles, children }: { roles?: UserRole[]; children: React.ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="app-container">
        <div className="card">جاري التحقق من الجلسة...</div>
      </div>
    );
  }
  if (!user) return <Navigate to="/auth" replace />;
  if (roles && !roles.includes(user.role)) return <Navigate to="/" replace />;
  return <>{children}</>;
}

function AppShell() {
  return (
    <BrowserRouter>
      <NavigationShell />
      <Routes>
        <Route path="/" element={<SplashWelcomePage />} />
        <Route path="/auth" element={<AuthPage />} />

        <Route
          path="/onboarding/student"
          element={
            <ProtectedRoute roles={['student']}>
              <StudentOnboardingPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/onboarding/teacher"
          element={
            <ProtectedRoute roles={['teacher']}>
              <TeacherOnboardingPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/onboarding/parent"
          element={
            <ProtectedRoute roles={['parent']}>
              <ParentOnboardingPage />
            </ProtectedRoute>
          }
        />

        <Route
          path="/student"
          element={
            <ProtectedRoute roles={['student']}>
              <StudentHomePage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/student/classroom/:classroomId"
          element={
            <ProtectedRoute roles={['student']}>
              <StudentSubjectHubPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/student/lesson/:lessonId"
          element={
            <ProtectedRoute roles={['student', 'teacher']}>
              <LessonWorkspacePage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/student/avatar"
          element={
            <ProtectedRoute roles={['student']}>
              <AvatarStudioPage />
            </ProtectedRoute>
          }
        />

        <Route
          path="/teacher"
          element={
            <ProtectedRoute roles={['teacher']}>
              <TeacherDashboardPage />
            </ProtectedRoute>
          }
        />

        <Route
          path="/parent"
          element={
            <ProtectedRoute roles={['parent']}>
              <ParentDashboardPage />
            </ProtectedRoute>
          }
        />

        <Route
          path="/admin/ai"
          element={
            <ProtectedRoute roles={['admin']}>
              <AdminAiSettingsPage />
            </ProtectedRoute>
          }
        />

        <Route
          path="/settings"
          element={
            <ProtectedRoute>
              <SettingsPage />
            </ProtectedRoute>
          }
        />

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <CompanionWidget />
    </BrowserRouter>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <ThemeProvider>
        <CompanionProvider>
          <AppShell />
        </CompanionProvider>
      </ThemeProvider>
    </AuthProvider>
  );
}
