import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { LanguageProvider } from './context/LanguageContext';
import { AuthProvider } from './context/AuthContext';
import { Navbar } from './components/common/Navbar';
import { Footer } from './components/common/Footer';
import { HomePage } from './pages/HomePage';
import { RegisterPage } from './pages/RegisterPage';
import { LoginPage } from './pages/LoginPage';
import { OnboardingPage } from './pages/OnboardingPage';
import { DashboardPlaceholderPage } from './pages/DashboardPlaceholderPage';
import { ExamDetailsPlaceholderPage } from './pages/ExamDetailsPlaceholderPage';
import { ProtectedRoute } from './components/auth/ProtectedRoute';
import { PublicOnlyRoute } from './components/auth/PublicOnlyRoute';

export const App: React.FC = () => {
  return (
    <LanguageProvider>
      <AuthProvider>
        <BrowserRouter>
          <div className="min-h-screen bg-[#F8F7FC] text-darkText font-sans flex flex-col justify-between selection:bg-brand-200 selection:text-deepPurple">
            {/* Sticky Navigation */}
            <Navbar />

            {/* Main Route Content */}
            <main className="flex-1">
              <Routes>
                {/* Public Homepage & Exam Details */}
                <Route path="/" element={<HomePage />} />
                <Route path="/exams/:examId" element={<ExamDetailsPlaceholderPage />} />

                {/* Authentication Routes (Public only) */}
                <Route
                  path="/register"
                  element={
                    <PublicOnlyRoute>
                      <RegisterPage />
                    </PublicOnlyRoute>
                  }
                />
                <Route
                  path="/login"
                  element={
                    <PublicOnlyRoute>
                      <LoginPage />
                    </PublicOnlyRoute>
                  }
                />

                {/* Onboarding Route (Protected: requires authentication, but not yet onboarding) */}
                <Route
                  path="/onboarding"
                  element={
                    <ProtectedRoute requireOnboarding={false}>
                      <OnboardingPage />
                    </ProtectedRoute>
                  }
                />

                {/* Student Workspace (Protected: requires completed onboarding) */}
                <Route
                  path="/app/dashboard"
                  element={
                    <ProtectedRoute requireOnboarding={true}>
                      <DashboardPlaceholderPage />
                    </ProtectedRoute>
                  }
                />

                {/* Fallback route */}
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </main>

            {/* Global Footer */}
            <Footer />
          </div>
        </BrowserRouter>
      </AuthProvider>
    </LanguageProvider>
  );
};

export default App;
