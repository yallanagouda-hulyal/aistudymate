import React, { useRef, useEffect } from 'react';
import {
  Bot,
  Sparkles,
  Loader2,
  AlertCircle,
  RefreshCw,
  BookOpen,
  MessageSquare,
} from 'lucide-react';
import { TutorConversation, TutorMessage } from '../../types/tutor';
import { TutorMessageBubble } from './TutorMessageBubble';
import { TutorChatInput } from './TutorChatInput';
import { TutorFollowUpSuggestions } from './TutorFollowUpSuggestions';

export interface TutorChatWindowProps {
  conversation: TutorConversation | null;
  messages: TutorMessage[];
  loadingMessages: boolean;
  isSubmitting: boolean;
  submitError: string | null;
  onSendMessage: (content: string) => void;
  onRetryLastMessage?: () => void;
  onOpenPdfPage?: (pageNumber: number) => void;
  documentTitle?: string;
  onToggleSidebarMobile?: () => void;
  onTogglePdfPreview?: () => void;
  showPdfPreviewToggle?: boolean;
  isPdfPreviewOpen?: boolean;
}

export const TutorChatWindow: React.FC<TutorChatWindowProps> = ({
  conversation,
  messages,
  loadingMessages,
  isSubmitting,
  submitError,
  onSendMessage,
  onRetryLastMessage,
  onOpenPdfPage,
  documentTitle = 'Study Document',
  onToggleSidebarMobile,
  onTogglePdfPreview,
  showPdfPreviewToggle = false,
  isPdfPreviewOpen = false,
}) => {
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Auto-scroll to bottom on new messages or during response generation
  const scrollToBottom = (smooth = true) => {
    messagesEndRef.current?.scrollIntoView({
      behavior: smooth ? 'smooth' : 'auto',
    });
  };

  useEffect(() => {
    scrollToBottom(true);
  }, [messages.length, isSubmitting]);

  // Starter ideas when conversation is brand new
  const STARTER_PROMPTS = [
    'Explain the central thesis or concept introduced in this document.',
    'What are the key definitions and formulas that I must remember for the exam?',
    'Are there any notable case laws, exceptions, or principles discussed?',
    'Give me a concise 5-point summary of the core principles.',
  ];

  return (
    <div className="flex-1 flex flex-col h-full bg-slate-50/50 overflow-hidden relative">
      {/* Top Banner / Session Header */}
      <div className="px-4 py-3 bg-white border-b border-slate-200 flex items-center justify-between gap-3 shrink-0 shadow-2xs">
        <div className="flex items-center gap-2 min-w-0">
          {onToggleSidebarMobile && (
            <button
              type="button"
              onClick={onToggleSidebarMobile}
              className="p-1.5 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-100 md:hidden"
              title="Open Conversations"
            >
              <MessageSquare className="w-4 h-4" />
            </button>
          )}

          <div className="w-8 h-8 rounded-xl bg-linear-to-tr from-brand-500 to-indigo-600 text-white flex items-center justify-center shrink-0 shadow-xs">
            <Bot className="w-4 h-4" />
          </div>

          <div className="min-w-0">
            <h2 className="text-xs sm:text-sm font-bold text-slate-900 truncate">
              {conversation ? conversation.title : 'AI Study Tutor'}
            </h2>
            <p className="text-[11px] text-slate-500 truncate flex items-center gap-1">
              <BookOpen className="w-3 h-3 text-brand-600 shrink-0" />
              <span>Grounded in: <strong className="text-slate-700">{documentTitle}</strong></span>
            </p>
          </div>
        </div>

        {/* Optional Toggle PDF Split-Screen Button */}
        {showPdfPreviewToggle && onTogglePdfPreview && (
          <button
            type="button"
            onClick={onTogglePdfPreview}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all cursor-pointer ${
              isPdfPreviewOpen
                ? 'bg-brand-50 text-brand-700 border-brand-300'
                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5 text-brand-600" />
            <span className="hidden sm:inline">
              {isPdfPreviewOpen ? 'Hide PDF' : 'View PDF'}
            </span>
          </button>
        )}
      </div>

      {/* Messages Scrollable Container */}
      <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-2">
        {loadingMessages ? (
          <div className="flex flex-col items-center justify-center h-full text-slate-400 space-y-3 py-12">
            <Loader2 className="w-8 h-8 text-brand-500 animate-spin" />
            <p className="text-xs font-medium text-slate-600">
              Loading conversation messages...
            </p>
          </div>
        ) : messages.length === 0 ? (
          /* Empty State */
          <div className="max-w-lg mx-auto py-8 text-center space-y-5">
            <div className="w-14 h-14 rounded-2xl bg-linear-to-tr from-brand-100 to-indigo-100 text-brand-700 flex items-center justify-center mx-auto shadow-inner border border-brand-200">
              <Bot className="w-7 h-7" />
            </div>

            <div className="space-y-2">
              <h3 className="text-base font-bold text-slate-900">
                Welcome to your AI Study Tutor
              </h3>
              <p className="text-xs text-slate-500 leading-relaxed max-w-md mx-auto">
                Ask any question about <strong>{documentTitle}</strong>. Every response is grounded in your document with clickable page citations.
              </p>
            </div>

            {/* Quick-starter questions */}
            <div className="text-left space-y-2 pt-2">
              <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider px-1 flex items-center gap-1">
                <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                Suggested Questions to Begin:
              </p>
              <div className="grid grid-cols-1 gap-2">
                {STARTER_PROMPTS.map((prompt, idx) => (
                  <button
                    key={`start-${idx}`}
                    type="button"
                    onClick={() => onSendMessage(prompt)}
                    disabled={isSubmitting}
                    className="text-left text-xs p-3 rounded-xl bg-white hover:bg-brand-50/70 border border-slate-200 hover:border-brand-300 text-slate-700 hover:text-brand-900 transition-all cursor-pointer shadow-2xs group flex items-center justify-between gap-2"
                  >
                    <span>{prompt}</span>
                    <Sparkles className="w-3.5 h-3.5 text-slate-300 group-hover:text-brand-500 shrink-0" />
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : (
          /* Message Stream */
          <>
            {messages.map((msg) => (
              <TutorMessageBubble
                key={msg._id}
                message={msg}
                onOpenPdfPage={onOpenPdfPage}
              />
            ))}

            {/* Thinking / Submitting state bubble */}
            {isSubmitting && (
              <div className="flex justify-start gap-2.5 sm:gap-3 my-4 animate-in fade-in duration-150">
                <div className="w-8 h-8 rounded-full bg-linear-to-tr from-brand-600 to-indigo-600 text-white flex items-center justify-center shrink-0 shadow-xs mt-1">
                  <Bot className="w-4 h-4" />
                </div>
                <div className="bg-white rounded-2xl rounded-tl-xs border border-slate-200 p-4 shadow-xs text-slate-700 flex items-center gap-3">
                  <Loader2 className="w-4 h-4 text-brand-600 animate-spin" />
                  <span className="text-xs font-medium text-slate-600">
                    AI Tutor is consulting document pages and formulating answer...
                  </span>
                </div>
              </div>
            )}

            {/* Submission Error Card */}
            {submitError && (
              <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-start gap-2.5 my-3">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <div className="flex-1 space-y-1">
                  <p className="font-semibold">{submitError}</p>
                  <p className="text-[11px] text-rose-600">
                    Please check your question and network connection.
                  </p>
                </div>
                {onRetryLastMessage && (
                  <button
                    type="button"
                    onClick={onRetryLastMessage}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold cursor-pointer shadow-2xs"
                  >
                    <RefreshCw className="w-3 h-3" />
                    Retry
                  </button>
                )}
              </div>
            )}
          </>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Follow-up suggestions if there are messages and tutor is idle */}
      {messages.length > 0 && !isSubmitting && (
        <TutorFollowUpSuggestions
          onSelectSuggestion={onSendMessage}
          disabled={isSubmitting}
        />
      )}

      {/* Input area */}
      <TutorChatInput
        onSendMessage={onSendMessage}
        isSubmitting={isSubmitting}
        disabled={loadingMessages}
      />
    </div>
  );
};
