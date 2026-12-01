import React from 'react';
import { Sparkles } from 'lucide-react';

export interface TutorFollowUpSuggestionsProps {
  suggestions?: string[];
  onSelectSuggestion: (question: string) => void;
  disabled?: boolean;
}

const DEFAULT_SUGGESTIONS = [
  'Can you give an exam-oriented example of this concept?',
  'What are the key exceptions or conditions mentioned?',
  'How might this topic be tested in a competitive exam?',
  'Can you summarize the core points from this section?',
];

export const TutorFollowUpSuggestions: React.FC<TutorFollowUpSuggestionsProps> = ({
  suggestions = DEFAULT_SUGGESTIONS,
  onSelectSuggestion,
  disabled = false,
}) => {
  if (!suggestions || suggestions.length === 0) return null;

  return (
    <div className="px-4 py-2 bg-slate-50/80 border-t border-slate-100/90">
      <div className="flex items-center gap-1.5 mb-2 text-xs font-medium text-slate-500">
        <Sparkles className="w-3.5 h-3.5 text-brand-500" />
        <span>Suggested follow-up questions:</span>
      </div>
      <div className="flex flex-wrap gap-2">
        {suggestions.map((text, idx) => (
          <button
            key={`sug-${idx}`}
            type="button"
            disabled={disabled}
            onClick={() => onSelectSuggestion(text)}
            className="text-left text-xs px-3 py-1.5 rounded-full bg-white hover:bg-brand-50 text-slate-700 hover:text-brand-700 border border-slate-200 hover:border-brand-300 transition-colors cursor-pointer shadow-2xs disabled:opacity-50 disabled:pointer-events-none"
          >
            {text}
          </button>
        ))}
      </div>
    </div>
  );
};
