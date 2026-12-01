import React from 'react';
import {
  FileText,
  BookOpen,
  GraduationCap,
  Eye,
  Layers,
  Network,
  MessageSquare,
} from 'lucide-react';

export type WorkspaceTab =
  | 'notes'
  | 'summaries'
  | 'quizzes'
  | 'mind-maps'
  | 'flashcards'
  | 'tutor'
  | 'pdf-preview'
  | 'extraction-details';

export interface WorkspaceNavigationProps {
  activeTab: WorkspaceTab;
  onTabChange: (tab: WorkspaceTab) => void;
  notesCount: number;
  summariesCount: number;
  quizzesCount: number;
  mindMapsCount?: number;
  flashcardsCount?: number;
  tutorCount?: number;
  pageCount: number;
}

export const WorkspaceNavigation: React.FC<WorkspaceNavigationProps> = ({
  activeTab,
  onTabChange,
  notesCount,
  summariesCount,
  quizzesCount,
  mindMapsCount = 0,
  flashcardsCount = 0,
  tutorCount,
  pageCount,
}) => {
  const navItems: Array<{
    id: WorkspaceTab;
    label: string;
    icon: React.FC<{ className?: string }>;
    badge?: number;
  }> = [
    {
      id: 'notes',
      label: 'AI Notes',
      icon: FileText,
      badge: notesCount,
    },
    {
      id: 'summaries',
      label: 'Summaries',
      icon: BookOpen,
      badge: summariesCount,
    },
    {
      id: 'quizzes',
      label: 'Practice Quizzes',
      icon: GraduationCap,
      badge: quizzesCount,
    },
    {
      id: 'mind-maps',
      label: 'Mind Maps',
      icon: Network,
      badge: mindMapsCount,
    },
    {
      id: 'flashcards',
      label: 'Flashcards',
      icon: Layers,
      badge: flashcardsCount,
    },
    {
      id: 'tutor',
      label: 'AI Tutor',
      icon: MessageSquare,
      badge: tutorCount,
    },
    {
      id: 'pdf-preview',
      label: 'PDF Reader',
      icon: Eye,
    },
    {
      id: 'extraction-details',
      label: 'Page Breakdown',
      icon: Layers,
      badge: pageCount,
    },
  ];

  return (
    <nav
      aria-label="Workspace Views"
      className="bg-white border-b border-slate-200/90 px-4 sm:px-6 shrink-0 overflow-x-auto"
    >
      <div className="flex items-center gap-1 sm:gap-2 min-w-max">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onTabChange(item.id)}
              className={`relative inline-flex items-center gap-2 px-3 py-2.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap border-b-2 -mb-px ${
                isActive
                  ? 'border-brand-600 text-brand-700 font-semibold'
                  : 'border-transparent text-slate-600 hover:text-slate-900 hover:border-slate-300'
              }`}
            >
              <Icon
                className={`w-3.5 h-3.5 shrink-0 ${
                  isActive ? 'text-brand-600' : 'text-slate-400'
                }`}
              />
              <span>{item.label}</span>
              {typeof item.badge === 'number' && (
                <span
                  className={`px-1.5 py-0.2 rounded-full text-[10px] font-semibold transition-colors ${
                    isActive
                      ? 'bg-brand-50 text-brand-700 border border-brand-200/80'
                      : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </nav>
  );
};
