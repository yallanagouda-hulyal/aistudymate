import React, { useState } from 'react';
import { NavLink, Outlet, useNavigate, useLocation, Link } from 'react-router-dom';
import { 
  Sparkles, 
  LayoutDashboard, 
  FolderKanban, 
  FileText, 
  Layers, 
  GraduationCap, 
  Timer, 
  CalendarDays, 
  BarChart3, 
  BookMarked, 
  Newspaper, 
  Settings, 
  Menu, 
  X, 
  LogOut, 
  Languages, 
  ChevronRight,
  Home,
  Network,
  Bot
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';

interface SidebarNavItem {
  id: string;
  labelEn: string;
  labelKn: string;
  path: string;
  icon: typeof LayoutDashboard;
  isAvailable: boolean;
  phaseBadge?: string;
}

const SIDEBAR_ITEMS: SidebarNavItem[] = [
  {
    id: 'overview',
    labelEn: 'Overview',
    labelKn: 'ಅವಲೋಕನ (Overview)',
    path: '/dashboard',
    icon: LayoutDashboard,
    isAvailable: true,
  },
  {
    id: 'library',
    labelEn: 'My Library',
    labelKn: 'ನನ್ನ ಲೈಬ್ರರಿ',
    path: '/dashboard/library',
    icon: FolderKanban,
    isAvailable: false,
    phaseBadge: 'Phase 4',
  },
  {
    id: 'notes',
    labelEn: 'AI Notes',
    labelKn: 'ಎಐ ಟಿಪ್ಪಣಿಗಳು',
    path: '/dashboard/notes',
    icon: FileText,
    isAvailable: false,
    phaseBadge: 'Phase 5',
  },
  {
    id: 'summaries',
    labelEn: 'AI Summaries',
    labelKn: 'ಎಐ ಸಾರಾಂಶ',
    path: '/dashboard/summaries',
    icon: Sparkles,
    isAvailable: false,
    phaseBadge: 'Phase 5',
  },
  {
    id: 'quizzes',
    labelEn: 'AI Quiz',
    labelKn: 'ಎಐ ರಸಪ್ರಶ್ನೆ',
    path: '/dashboard/quizzes',
    icon: GraduationCap,
    isAvailable: true,
  },
  {
    id: 'mindMaps',
    labelEn: 'AI Mind Maps',
    labelKn: 'ಎಐ ಮೈಂಡ್ ಮ್ಯಾಪ್‌ಗಳು',
    path: '/dashboard/mind-maps',
    icon: Network,
    isAvailable: true,
  },
  {
    id: 'mockTests',
    labelEn: 'Mock Tests',
    labelKn: 'ಅಣಕು ಪರೀಕ್ಷೆಗಳು',
    path: '/dashboard/mock-tests',
    icon: Timer,
    isAvailable: true,
  },
  {
    id: 'flashcards',
    labelEn: 'Flashcards',
    labelKn: 'ಫ್ಲ್ಯಾಶ್‌ಕಾರ್ಡ್‌ಗಳು',
    path: '/dashboard/flashcards',
    icon: Layers,
    isAvailable: true,
  },
  {
    id: 'tutor',
    labelEn: 'AI Study Tutor',
    labelKn: 'ಎಐ ಅಧ್ಯಯನ ಬೋಧಕ',
    path: '/dashboard/tutor',
    icon: Bot,
    isAvailable: true,
  },
  {
    id: 'planner',
    labelEn: 'Study Planner',
    labelKn: 'ಅಧ್ಯಯನ ಯೋಜಕ',
    path: '/dashboard/planner',
    icon: CalendarDays,
    isAvailable: false,
    phaseBadge: 'v1.1',
  },
  {
    id: 'performance',
    labelEn: 'Performance',
    labelKn: 'ಪ್ರಗತಿ ವಿಶ್ಲೇಷಣೆ',
    path: '/dashboard/performance',
    icon: BarChart3,
    isAvailable: false,
    phaseBadge: 'v1.2',
  },
  {
    id: 'pyqBank',
    labelEn: 'Previous Year Questions',
    labelKn: 'ಹಿಂದಿನ ಪ್ರಶ್ನೆಗಳು',
    path: '/dashboard/previous-papers',
    icon: BookMarked,
    isAvailable: false,
    phaseBadge: 'v1.2',
  },
  {
    id: 'currentAffairs',
    labelEn: 'Current Affairs',
    labelKn: 'ಪ್ರಚಲಿತ ಘಟನೆಗಳು',
    path: '/dashboard/current-affairs',
    icon: Newspaper,
    isAvailable: false,
    phaseBadge: 'v2.0',
  },
  {
    id: 'profile',
    labelEn: 'Profile & Settings',
    labelKn: 'ಪ್ರೊಫೈಲ್ & ಸೆಟ್ಟಿಂಗ್ಸ್',
    path: '/dashboard/profile',
    icon: Settings,
    isAvailable: true,
  },
];

export const DashboardLayout: React.FC = () => {
  const { student, logout } = useAuth();
  const { language } = useLanguage();
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState<boolean>(false);
  const [profileDropdownOpen, setProfileDropdownOpen] = useState<boolean>(false);
  const navigate = useNavigate();
  const location = useLocation();

  const isKn = language === 'kn';

  const handleLogout = async () => {
    await logout();
    navigate('/', { replace: true });
  };

  // Determine current active page title
  const currentItem = SIDEBAR_ITEMS.find((item) => {
    if (item.path === '/dashboard') {
      return location.pathname === '/dashboard';
    }
    return location.pathname.startsWith(item.path);
  });
  const pageTitle = currentItem ? (isKn ? currentItem.labelKn : currentItem.labelEn) : 'Dashboard';

  return (
    <div className="min-h-screen bg-[#F8F7FC] flex flex-col lg:flex-row text-darkText font-sans">
      
      {/* ========================================================= */}
      {/* DESKTOP SIDEBAR */}
      {/* ========================================================= */}
      <aside className="hidden lg:flex flex-col w-64 bg-white border-r border-surface-border shrink-0 sticky top-0 h-screen overflow-y-auto">
        {/* Brand header */}
        <div className="p-6 border-b border-surface-border">
          <Link to="/" className="flex items-center space-x-3 group">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-deepPurple via-primaryPurple to-brand-500 flex items-center justify-center text-white shadow-soft group-hover:scale-105 transition-transform">
              <Sparkles className="w-5 h-5 text-brand-200" />
            </div>
            <div>
              <span className="text-lg font-black tracking-tight text-darkText block leading-tight">
                AI StudyMate
              </span>
              <span className="text-[10px] font-bold text-primaryPurple uppercase tracking-wider">
                Student Workspace
              </span>
            </div>
          </Link>
        </div>

        {/* Student Target Exams pill */}
        {student && (
          <div className="mx-4 mt-4 p-3 rounded-2xl bg-lavender/70 border border-brand-200">
            <span className="text-[10px] font-bold uppercase tracking-wider text-deepPurple block mb-1">
              {isKn ? 'ಉದ್ದೇಶಿತ ಪರೀಕ್ಷೆ' : 'Active Target Exams'}
            </span>
            <div className="flex flex-wrap gap-1">
              {student.targetExams.map((exam, idx) => (
                <span
                  key={idx}
                  className="px-2 py-0.5 rounded-lg text-[10px] font-bold bg-white text-primaryPurple border border-brand-200/80 shadow-soft-sm uppercase"
                >
                  {exam}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Navigation items list */}
        <nav className="flex-1 px-3 py-4 space-y-1">
          {SIDEBAR_ITEMS.map((item) => {
            const Icon = item.icon;
            const isExactOverview = item.path === '/dashboard' && location.pathname === '/dashboard';
            const isSubPath = item.path !== '/dashboard' && location.pathname.startsWith(item.path);
            const isActive = isExactOverview || isSubPath;

            return (
              <NavLink
                key={item.id}
                to={item.path}
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-semibold transition-all ${
                  isActive
                    ? 'bg-lavender text-primaryPurple font-bold shadow-soft-sm'
                    : 'text-slate-600 hover:text-darkText hover:bg-slate-50'
                }`}
              >
                <div className="flex items-center space-x-3">
                  <Icon className={`w-4 h-4 ${isActive ? 'text-primaryPurple' : 'text-slate-400'}`} />
                  <span>{isKn ? item.labelKn : item.labelEn}</span>
                </div>

                {!item.isAvailable && item.phaseBadge && (
                  <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-md bg-slate-100 text-slate-500 border border-slate-200">
                    Soon
                  </span>
                )}
              </NavLink>
            );
          })}
        </nav>

        {/* Sidebar Footer with Student Avatar & Logout */}
        {student && (
          <div className="p-4 border-t border-surface-border bg-slate-50/50 flex items-center justify-between">
            <Link to="/dashboard/profile" className="flex items-center space-x-2.5 overflow-hidden">
              <div className="w-8 h-8 rounded-xl bg-primaryPurple text-white font-bold flex items-center justify-center text-xs shrink-0 shadow-soft-sm">
                {student.name.charAt(0).toUpperCase()}
              </div>
              <div className="overflow-hidden">
                <span className="text-xs font-bold text-darkText block truncate">
                  {student.name}
                </span>
                <span className="text-[10px] text-slate-400 block truncate">
                  {student.dailyStudyGoal}m daily goal
                </span>
              </div>
            </Link>

            <button
              onClick={handleLogout}
              title="Logout"
              className="p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors shrink-0"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        )}
      </aside>

      {/* ========================================================= */}
      {/* MOBILE DRAWER */}
      {/* ========================================================= */}
      {mobileDrawerOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div 
            className="fixed inset-0 bg-darkText/50 backdrop-blur-sm"
            onClick={() => setMobileDrawerOpen(false)}
          />

          <div className="relative w-72 bg-white h-full flex flex-col shadow-2xl z-10 animate-in slide-in-from-left duration-200">
            {/* Drawer Header */}
            <div className="p-5 border-b border-surface-border flex items-center justify-between">
              <div className="flex items-center space-x-2.5">
                <div className="w-9 h-9 rounded-xl bg-primaryPurple flex items-center justify-center text-white">
                  <Sparkles className="w-4 h-4" />
                </div>
                <span className="font-black text-darkText">AI StudyMate</span>
              </div>
              <button
                onClick={() => setMobileDrawerOpen(false)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Mobile Nav Links */}
            <nav className="flex-1 p-3 overflow-y-auto space-y-1">
              {SIDEBAR_ITEMS.map((item) => {
                const Icon = item.icon;
                const isExactOverview = item.path === '/dashboard' && location.pathname === '/dashboard';
                const isSubPath = item.path !== '/dashboard' && location.pathname.startsWith(item.path);
                const isActive = isExactOverview || isSubPath;

                return (
                  <NavLink
                    key={item.id}
                    to={item.path}
                    onClick={() => setMobileDrawerOpen(false)}
                    className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-semibold ${
                      isActive
                        ? 'bg-lavender text-primaryPurple font-bold'
                        : 'text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center space-x-3">
                      <Icon className={`w-4 h-4 ${isActive ? 'text-primaryPurple' : 'text-slate-400'}`} />
                      <span>{isKn ? item.labelKn : item.labelEn}</span>
                    </div>
                    {!item.isAvailable && (
                      <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-500">
                        Soon
                      </span>
                    )}
                  </NavLink>
                );
              })}
            </nav>

            {/* Mobile Drawer Footer */}
            <div className="p-4 border-t border-surface-border space-y-2">
              <Link
                to="/"
                onClick={() => setMobileDrawerOpen(false)}
                className="w-full py-2 px-3 rounded-xl text-xs font-semibold text-slate-600 flex items-center gap-2 hover:bg-slate-50"
              >
                <Home className="w-4 h-4" />
                <span>Public Homepage</span>
              </Link>
              <button
                onClick={handleLogout}
                className="w-full py-2 px-3 rounded-xl text-xs font-bold text-rose-600 bg-rose-50 flex items-center justify-center gap-2"
              >
                <LogOut className="w-4 h-4" />
                <span>Log Out</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* MAIN CONTAINER */}
      {/* ========================================================= */}
      <div className="flex-1 flex flex-col min-w-0">
        
        {/* Top Navbar */}
        <header className="h-16 bg-white border-b border-surface-border px-4 sm:px-8 flex items-center justify-between sticky top-0 z-30 shadow-soft-sm">
          
          <div className="flex items-center space-x-3">
            {/* Mobile Hamburger Button */}
            <button
              onClick={() => setMobileDrawerOpen(true)}
              className="lg:hidden p-2 rounded-xl text-slate-700 hover:bg-slate-100 focus:outline-none"
            >
              <Menu className="w-5 h-5" />
            </button>

            {/* Breadcrumb / Page Title */}
            <div className="flex items-center space-x-2 text-xs">
              <span className="text-slate-400 hidden sm:inline">Workspace</span>
              <ChevronRight className="w-3.5 h-3.5 text-slate-300 hidden sm:inline" />
              <h2 className="text-sm font-bold text-darkText">{pageTitle}</h2>
            </div>
          </div>

          {/* Right Header Actions */}
          <div className="flex items-center space-x-3">
            
            {/* Homepage Shortcut */}
            <Link
              to="/"
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-slate-600 hover:text-primaryPurple hover:bg-lavender/50 border border-transparent hover:border-brand-200 transition-colors"
            >
              <Home className="w-3.5 h-3.5" />
              <span>Public Site</span>
            </Link>

            {/* Language Pill */}
            {student && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-lavender text-primaryPurple border border-brand-200">
                <Languages className="w-3.5 h-3.5" />
                <span>{student.preferredLanguage}</span>
              </span>
            )}

            {/* Student Profile Dropdown */}
            {student && (
              <div className="relative">
                <button
                  onClick={() => setProfileDropdownOpen(!profileDropdownOpen)}
                  className="flex items-center space-x-2 p-1.5 pr-2.5 rounded-2xl hover:bg-slate-100 transition-colors focus:outline-none border border-surface-border"
                >
                  <div className="w-7 h-7 rounded-xl bg-gradient-to-tr from-deepPurple to-primaryPurple text-white font-bold flex items-center justify-center text-xs shadow-soft-sm">
                    {student.name.charAt(0).toUpperCase()}
                  </div>
                  <span className="text-xs font-bold text-darkText hidden md:inline">
                    {student.name.split(' ')[0]}
                  </span>
                </button>

                {profileDropdownOpen && (
                  <div className="absolute right-0 mt-2 w-52 bg-white rounded-2xl shadow-soft-xl border border-surface-border py-2 z-50 animate-in fade-in duration-150">
                    <div className="px-4 py-2 border-b border-surface-border">
                      <p className="text-xs font-bold text-darkText truncate">{student.name}</p>
                      <p className="text-[10px] text-slate-400 truncate">{student.email}</p>
                    </div>

                    <Link
                      to="/dashboard/profile"
                      onClick={() => setProfileDropdownOpen(false)}
                      className="w-full text-left px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-lavender hover:text-primaryPurple flex items-center gap-2"
                    >
                      <Settings className="w-3.5 h-3.5" />
                      <span>Profile & Settings</span>
                    </Link>

                    <button
                      onClick={() => {
                        setProfileDropdownOpen(false);
                        handleLogout();
                      }}
                      className="w-full text-left px-4 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50 flex items-center gap-2"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>Log Out</span>
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </header>

        {/* Dashboard Dynamic View Content */}
        <main className="flex-1 p-4 sm:p-8 max-w-7xl mx-auto w-full">
          <Outlet />
        </main>

      </div>

    </div>
  );
};
