import React from 'react';
import { X, Sparkles, Clock, CheckCircle2, ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';

export interface QuickActionDetails {
  title: string;
  phase: string;
  description: string;
  upcomingFeatures: string[];
  routePath: string;
}

interface QuickActionModalProps {
  action: QuickActionDetails | null;
  onClose: () => void;
}

export const QuickActionModal: React.FC<QuickActionModalProps> = ({ action, onClose }) => {
  if (!action) return null;

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-darkText/60 backdrop-blur-sm flex items-center justify-center p-4 sm:p-6 animate-in fade-in duration-200">
      <div 
        className="bg-white rounded-3xl max-w-lg w-full shadow-2xl border border-surface-border overflow-hidden relative"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="bg-gradient-to-r from-deepPurple to-primaryPurple p-6 text-white flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-xl bg-white/10 backdrop-blur-md flex items-center justify-center border border-white/20">
              <Sparkles className="w-5 h-5 text-brand-200" />
            </div>
            <div>
              <span className="text-[10px] uppercase font-bold tracking-wider text-brand-200 block">
                {action.phase} Feature
              </span>
              <h3 className="text-lg font-bold">{action.title}</h3>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-4">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-amber-50 text-amber-800 border border-amber-200">
            <Clock className="w-3.5 h-3.5 text-amber-600" />
            <span>Currently in Development — Unlocks Next</span>
          </div>

          <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
            {action.description}
          </p>

          <div className="p-4 rounded-2xl bg-lavender/50 border border-brand-200 space-y-2">
            <h4 className="text-xs font-bold text-deepPurple">What will be included:</h4>
            <ul className="space-y-1.5 text-xs text-slate-700">
              {action.upcomingFeatures.map((feat, idx) => (
                <li key={idx} className="flex items-center gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  <span>{feat}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Footer */}
        <div className="bg-slate-50 border-t border-surface-border p-4 flex items-center justify-between">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-200/60 transition-colors"
          >
            Dismiss
          </button>
          <Link
            to={action.routePath}
            onClick={onClose}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-primaryPurple text-white hover:bg-deepPurple shadow-soft transition-all"
          >
            <span>View Module Roadmap</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>
    </div>
  );
};
