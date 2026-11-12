import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { LanguageProvider } from './context/LanguageContext';
import { Navbar } from './components/common/Navbar';
import { Footer } from './components/common/Footer';
import { HomePage } from './pages/HomePage';
import { AuthPlaceholderPage } from './pages/AuthPlaceholderPage';
import { ExamDetailsPlaceholderPage } from './pages/ExamDetailsPlaceholderPage';

export const App: React.FC = () => {
  return (
    <LanguageProvider>
      <BrowserRouter>
        <div className="min-h-screen bg-[#F8F7FC] text-darkText font-sans flex flex-col justify-between selection:bg-brand-200 selection:text-deepPurple">
          {/* Sticky Navigation */}
          <Navbar />

          {/* Main Route Content */}
          <main className="flex-1">
            <Routes>
              <Route path="/" element={<HomePage />} />
              <Route path="/login" element={<AuthPlaceholderPage />} />
              <Route path="/register" element={<AuthPlaceholderPage />} />
              <Route path="/exams/:examId" element={<ExamDetailsPlaceholderPage />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </main>

          {/* Global Footer */}
          <Footer />
        </div>
      </BrowserRouter>
    </LanguageProvider>
  );
};

export default App;
