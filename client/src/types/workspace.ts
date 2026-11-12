export interface WorkspaceNavItem {
  id: string;
  path: string;
  iconName: string;
  badge?: string;
  badgeVariant?: 'beta' | 'new' | 'soon';
  releasePhase: 'MVP' | 'v1.1' | 'v1.2' | 'v2.0';
  isAvailableInBeta: boolean;
}

export const WORKSPACE_NAV_ITEMS: WorkspaceNavItem[] = [
  {
    id: 'dashboard',
    path: '/app/dashboard',
    iconName: 'LayoutDashboard',
    releasePhase: 'MVP',
    isAvailableInBeta: true,
  },
  {
    id: 'library',
    path: '/app/library',
    iconName: 'FolderKanban',
    releasePhase: 'MVP',
    isAvailableInBeta: true,
  },
  {
    id: 'notes',
    path: '/app/notes',
    iconName: 'FileText',
    badge: 'AI',
    badgeVariant: 'beta',
    releasePhase: 'MVP',
    isAvailableInBeta: true,
  },
  {
    id: 'summaries',
    path: '/app/summaries',
    iconName: 'Sparkles',
    badge: 'AI',
    badgeVariant: 'beta',
    releasePhase: 'MVP',
    isAvailableInBeta: true,
  },
  {
    id: 'practice',
    path: '/app/practice',
    iconName: 'GraduationCap',
    badge: 'AI Quiz',
    badgeVariant: 'beta',
    releasePhase: 'MVP',
    isAvailableInBeta: true,
  },
  {
    id: 'flashcards',
    path: '/app/flashcards',
    iconName: 'Layers',
    badgeVariant: 'soon',
    releasePhase: 'v1.1',
    isAvailableInBeta: false,
  },
  {
    id: 'mindmaps',
    path: '/app/mind-maps',
    iconName: 'Network',
    badgeVariant: 'soon',
    releasePhase: 'v1.1',
    isAvailableInBeta: false,
  },
  {
    id: 'planner',
    path: '/app/planner',
    iconName: 'CalendarDays',
    badgeVariant: 'soon',
    releasePhase: 'v1.1',
    isAvailableInBeta: false,
  },
  {
    id: 'mockTests',
    path: '/app/mock-exams',
    iconName: 'Timer',
    badgeVariant: 'soon',
    releasePhase: 'v1.2',
    isAvailableInBeta: false,
  },
  {
    id: 'pyqBank',
    path: '/app/previous-papers',
    iconName: 'BookMarked',
    badgeVariant: 'soon',
    releasePhase: 'v1.2',
    isAvailableInBeta: false,
  },
  {
    id: 'analytics',
    path: '/app/analytics',
    iconName: 'BarChart3',
    badgeVariant: 'soon',
    releasePhase: 'v1.2',
    isAvailableInBeta: false,
  },
  {
    id: 'tutor',
    path: '/app/ai-tutor',
    iconName: 'Bot',
    badgeVariant: 'soon',
    releasePhase: 'v2.0',
    isAvailableInBeta: false,
  },
  {
    id: 'currentAffairs',
    path: '/app/current-affairs',
    iconName: 'Newspaper',
    badgeVariant: 'soon',
    releasePhase: 'v2.0',
    isAvailableInBeta: false,
  },
  {
    id: 'settings',
    path: '/app/settings',
    iconName: 'Settings',
    releasePhase: 'MVP',
    isAvailableInBeta: true,
  },
];
