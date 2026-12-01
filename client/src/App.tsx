import React from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { LanguageProvider } from './context/LanguageContext';
import { AuthProvider } from './context/AuthContext';
import { Navbar } from './components/common/Navbar';
import { Footer } from './components/common/Footer';
import { HomePage } from './pages/HomePage';
import { RegisterPage } from './pages/RegisterPage';
import { LoginPage } from './pages/LoginPage';
import { OnboardingPage } from './pages/OnboardingPage';
import { ExamDetailsPlaceholderPage } from './pages/ExamDetailsPlaceholderPage';
import { ProtectedRoute } from './components/auth/ProtectedRoute';
import { PublicOnlyRoute } from './components/auth/PublicOnlyRoute';
import { DashboardLayout } from './components/dashboard/DashboardLayout';
import { DashboardOverviewPage } from './pages/dashboard/DashboardOverviewPage';
import { StudyLibraryPage } from './pages/dashboard/StudyLibraryPage';
import { AINotesPage } from './pages/dashboard/AINotesPage';
import { AISummariesPage } from './pages/dashboard/AISummariesPage';
import { AIQuizzesPage } from './pages/dashboard/AIQuizzesPage';
import { AIMindMapsPage } from './pages/dashboard/AIMindMapsPage';
import { AIMockTestsPage } from './pages/dashboard/AIMockTestsPage';
import { AIFlashcardsPage } from './pages/dashboard/AIFlashcardsPage';
import { AITutorPage } from './pages/dashboard/AITutorPage';
import { ProfileSettingsPage } from './pages/dashboard/ProfileSettingsPage';
import { ComingSoonWorkspacePage } from './pages/dashboard/ComingSoonWorkspacePage';

const AppContent: React.FC = () => {
  const location = useLocation();
  const isDashboardRoute = location.pathname.startsWith('/dashboard');

  return (
    <div className="min-h-screen bg-[#F8F7FC] text-darkText font-sans flex flex-col justify-between selection:bg-brand-200 selection:text-deepPurple">
      {/* Show marketing navbar only on public pages */}
      {!isDashboardRoute && <Navbar />}

      {/* Main Route Content */}
      <main className="flex-1 flex flex-col">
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

          {/* ======================================================== */}
          {/* PROTECTED STUDENT DASHBOARD & WORKSPACE ROUTES           */}
          {/* ======================================================== */}
          <Route
            path="/dashboard"
            element={
              <ProtectedRoute requireOnboarding={true}>
                <DashboardLayout />
              </ProtectedRoute>
            }
          >
            {/* Dashboard Overview */}
            <Route index element={<DashboardOverviewPage />} />

            {/* Workspace Modules */}
            <Route path="library" element={<StudyLibraryPage />} />
            <Route path="notes" element={<AINotesPage />} />
            <Route path="summaries" element={<AISummariesPage />} />
            <Route path="quizzes" element={<AIQuizzesPage />} />
            <Route path="quizzes/:quizId" element={<AIQuizzesPage />} />
            <Route path="mind-maps" element={<AIMindMapsPage />} />
            <Route path="mind-maps/:mindMapId" element={<AIMindMapsPage />} />
            <Route path="mock-tests" element={<AIMockTestsPage />} />
            <Route path="mock-tests/:testId" element={<AIMockTestsPage />} />
            <Route path="flashcards" element={<AIFlashcardsPage />} />
            <Route path="flashcards/:deckName" element={<AIFlashcardsPage />} />
            <Route path="tutor" element={<AITutorPage />} />
            <Route path="planner" element={<ComingSoonWorkspacePage moduleKey="planner" />} />
            <Route path="performance" element={<ComingSoonWorkspacePage moduleKey="performance" />} />
            <Route path="previous-papers" element={<ComingSoonWorkspacePage moduleKey="previous-papers" />} />
            <Route path="current-affairs" element={<ComingSoonWorkspacePage moduleKey="current-affairs" />} />

            {/* Profile & Settings */}
            <Route path="profile" element={<ProfileSettingsPage />} />
          </Route>

          {/* Backward compatibility route */}
          <Route path="/app/dashboard" element={<Navigate to="/dashboard" replace />} />

          {/* Fallback route */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>

      {/* Show marketing footer only on public pages */}
      {!isDashboardRoute && <Footer />}
    </div>
  );
};

export const App: React.FC = () => {
  return (
    <LanguageProvider>
      <AuthProvider>
        <BrowserRouter>
          <AppContent />
        </BrowserRouter>
      </AuthProvider>
    </LanguageProvider>
  );
};

export default App;
