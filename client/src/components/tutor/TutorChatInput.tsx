import React, { useState, useRef, useEffect } from 'react';
import { Send, Loader2 } from 'lucide-react';

export interface TutorChatInputProps {
  onSendMessage: (content: string) => void;
  disabled?: boolean;
  isSubmitting?: boolean;
  placeholder?: string;
  initialValue?: string;
}

const MAX_CHAR_COUNT = 1000;

export const TutorChatInput: React.FC<TutorChatInputProps> = ({
  onSendMessage,
  disabled = false,
  isSubmitting = false,
  placeholder = 'Ask a question grounded in your uploaded PDF (e.g. "Explain the core concept on page 3")...',
  initialValue = '',
}) => {
  const [content, setContent] = useState<string>(initialValue);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (initialValue) {
      setContent(initialValue);
      if (textareaRef.current) {
        textareaRef.current.focus();
      }
    }
  }, [initialValue]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  const handleSubmit = () => {
    const trimmed = content.trim();
    if (!trimmed || disabled || isSubmitting) return;
    if (trimmed.length > MAX_CHAR_COUNT) return;

    onSendMessage(trimmed);
    setContent('');

    // Reset textarea height
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
    }
  };

  const handleInput = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const target = e.target;
    setContent(target.value);
    // Auto-adjust height up to 160px
    target.style.height = 'auto';
    target.style.height = `${Math.min(target.scrollHeight, 160)}px`;
  };

  const charsLeft = MAX_CHAR_COUNT - content.length;
  const isOverLimit = charsLeft < 0;
  const canSubmit = content.trim().length > 0 && !disabled && !isSubmitting && !isOverLimit;

  return (
    <div className="p-3 sm:p-4 bg-white border-t border-slate-200">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleSubmit();
        }}
        className="relative"
      >
        <div className="relative flex items-end gap-2 bg-slate-50 border border-slate-300 focus-within:border-brand-500 focus-within:ring-2 focus-within:ring-brand-500/20 rounded-2xl p-2 transition-all shadow-inner">
          <textarea
            ref={textareaRef}
            rows={1}
            value={content}
            onChange={handleInput}
            onKeyDown={handleKeyDown}
            disabled={disabled || isSubmitting}
            placeholder={placeholder}
            maxLength={MAX_CHAR_COUNT + 10}
            className="w-full bg-transparent resize-none text-sm text-slate-800 placeholder-slate-400 focus:outline-hidden py-1 px-2 min-h-[38px] max-h-[160px] leading-relaxed disabled:opacity-50"
          />

          <button
            type="submit"
            disabled={!canSubmit}
            aria-label="Send Message"
            title={canSubmit ? 'Send question (Enter)' : 'Type a question to send'}
            className="shrink-0 p-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 active:scale-95 text-white disabled:bg-slate-200 disabled:text-slate-400 disabled:scale-100 transition-all cursor-pointer shadow-xs disabled:cursor-not-allowed"
          >
            {isSubmitting ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Send className="w-4 h-4" />
            )}
          </button>
        </div>

        <div className="flex items-center justify-between mt-1.5 px-1 text-[11px] text-slate-400">
          <span className="hidden sm:inline">
            Press <kbd className="px-1 py-0.5 rounded bg-slate-100 border border-slate-200 font-mono text-[10px]">Enter</kbd> to send, <kbd className="px-1 py-0.5 rounded bg-slate-100 border border-slate-200 font-mono text-[10px]">Shift+Enter</kbd> for new line
          </span>
          <span className={`ml-auto ${isOverLimit ? 'text-rose-500 font-semibold' : ''}`}>
            {content.length}/{MAX_CHAR_COUNT}
          </span>
        </div>
      </form>
    </div>
  );
};
