import React from 'react';
import { Bot, User, AlertTriangle, ShieldCheck } from 'lucide-react';
import { TutorMessage } from '../../types/tutor';
import { MarkdownContentRenderer } from '../workspace/MarkdownContentRenderer';
import { TutorCitationChips } from './TutorCitationChips';

export interface TutorMessageBubbleProps {
  message: TutorMessage;
  onOpenPdfPage?: (pageNumber: number) => void;
}

export const TutorMessageBubble: React.FC<TutorMessageBubbleProps> = ({
  message,
  onOpenPdfPage,
}) => {
  const isUser = message.role === 'user';

  const formatTimestamp = (dateStr: string) => {
    try {
      const d = new Date(dateStr);
      return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    } catch {
      return '';
    }
  };

  if (isUser) {
    return (
      <div className="flex justify-end gap-2.5 sm:gap-3 my-3 sm:my-4 group">
        <div className="max-w-[85%] sm:max-w-[75%] flex flex-col items-end">
          <div className="flex items-center gap-1.5 mb-1 px-1">
            <span className="text-[11px] font-medium text-slate-400">You</span>
            <span className="text-[10px] text-slate-400">{formatTimestamp(message.createdAt)}</span>
          </div>
          <div className="bg-brand-600 text-white rounded-2xl rounded-tr-xs px-4 py-3 shadow-xs text-sm sm:text-base leading-relaxed break-words whitespace-pre-wrap">
            {message.content}
          </div>
        </div>
        <div className="w-8 h-8 rounded-full bg-brand-100 text-brand-700 border border-brand-200 flex items-center justify-center shrink-0 mt-5">
          <User className="w-4 h-4" />
        </div>
      </div>
    );
  }

  // Assistant / AI Tutor message
  return (
    <div className="flex justify-start gap-2.5 sm:gap-3 my-4 group">
      <div className="w-8 h-8 rounded-full bg-linear-to-tr from-brand-600 to-indigo-600 text-white flex items-center justify-center shrink-0 shadow-xs mt-1">
        <Bot className="w-4 h-4" />
      </div>

      <div className="max-w-[92%] sm:max-w-[85%] flex flex-col">
        {/* Header bar: Name, Grounding Badge, Confidence, Timestamp */}
        <div className="flex flex-wrap items-center gap-2 mb-1.5 px-1">
          <span className="text-xs font-bold text-slate-800">AI Study Tutor</span>

          {message.grounded ? (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
              <ShieldCheck className="w-3 h-3 text-emerald-600" />
              Grounded in PDF
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-50 text-amber-700 border border-amber-200">
              <AlertTriangle className="w-3 h-3 text-amber-600" />
              Out of Document Scope
            </span>
          )}

          {message.confidence && message.grounded && (
            <span className="text-[10px] text-slate-400 capitalize hidden sm:inline">
              Confidence: {message.confidence}
            </span>
          )}

          <span className="text-[10px] text-slate-400 ml-auto">
            {formatTimestamp(message.createdAt)}
          </span>
        </div>

        {/* Message Content Card */}
        <div className="bg-white rounded-2xl rounded-tl-xs border border-slate-200/90 p-4 sm:p-5 shadow-xs text-slate-800 space-y-3">
          <MarkdownContentRenderer
            content={message.content}
            onPageClick={onOpenPdfPage}
            className="text-sm leading-relaxed"
          />

          {/* Citations section */}
          {message.citedPages && message.citedPages.length > 0 && (
            <TutorCitationChips
              citedPages={message.citedPages}
              retrievedPages={message.retrievedPageReferences}
              onOpenPdfPage={onOpenPdfPage}
            />
          )}
        </div>
      </div>
    </div>
  );
};
