import React, { useState } from 'react';
import {
  MessageSquare,
  Plus,
  Trash2,
  Clock,
  Sparkles,
  X,
} from 'lucide-react';
import { TutorConversation } from '../../types/tutor';

export interface TutorConversationSidebarProps {
  conversations: TutorConversation[];
  activeConversationId: string | null;
  onSelectConversation: (conversationId: string) => void;
  onCreateConversation: () => void;
  onDeleteConversation: (conversationId: string) => Promise<void>;
  isCreating?: boolean;
  isOpenMobile?: boolean;
  onCloseMobile?: () => void;
}

export const TutorConversationSidebar: React.FC<TutorConversationSidebarProps> = ({
  conversations,
  activeConversationId,
  onSelectConversation,
  onCreateConversation,
  onDeleteConversation,
  isCreating = false,
  isOpenMobile = false,
  onCloseMobile,
}) => {
  const [conversationToDelete, setConversationToDelete] = useState<TutorConversation | null>(null);
  const [isDeleting, setIsDeleting] = useState<boolean>(false);

  const formatTimeAgo = (dateStr: string) => {
    try {
      const diffMs = Date.now() - new Date(dateStr).getTime();
      const diffMins = Math.floor(diffMs / (1000 * 60));
      if (diffMins < 1) return 'Just now';
      if (diffMins < 60) return `${diffMins}m ago`;
      const diffHours = Math.floor(diffMins / 60);
      if (diffHours < 24) return `${diffHours}h ago`;
      const diffDays = Math.floor(diffHours / 24);
      return `${diffDays}d ago`;
    } catch {
      return '';
    }
  };

  const handleDeleteConfirm = async () => {
    if (!conversationToDelete) return;
    try {
      setIsDeleting(true);
      await onDeleteConversation(conversationToDelete._id);
      setConversationToDelete(null);
    } catch (err) {
      console.error('Failed to delete conversation:', err);
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <>
      <aside
        className={`w-72 sm:w-80 border-r border-slate-200 bg-slate-50/70 flex flex-col shrink-0 transition-transform duration-200 ${
          isOpenMobile ? 'fixed inset-y-0 left-0 z-50 bg-white shadow-2xl' : 'hidden md:flex'
        }`}
      >
        {/* Sidebar Header */}
        <div className="p-3.5 border-b border-slate-200 flex items-center justify-between gap-2 bg-white">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-brand-50 border border-brand-200 flex items-center justify-center text-brand-600">
              <MessageSquare className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                Conversations
              </h3>
              <p className="text-[11px] text-slate-400">
                {conversations.length} session{conversations.length === 1 ? '' : 's'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={onCreateConversation}
              disabled={isCreating}
              title="Start New Conversation"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-brand-600 hover:bg-brand-700 active:scale-95 text-white text-xs font-semibold transition-all shadow-xs cursor-pointer disabled:opacity-50"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New</span>
            </button>

            {isOpenMobile && onCloseMobile && (
              <button
                type="button"
                onClick={onCloseMobile}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 md:hidden"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Conversation List */}
        <div className="flex-1 overflow-y-auto p-2 space-y-1.5">
          {conversations.length === 0 ? (
            <div className="p-6 text-center text-slate-400 space-y-2">
              <Sparkles className="w-8 h-8 text-brand-300 mx-auto" />
              <p className="text-xs font-medium text-slate-600">No conversations yet</p>
              <p className="text-[11px] text-slate-400">
                Click &ldquo;New&rdquo; to start asking questions grounded in this study document.
              </p>
            </div>
          ) : (
            conversations.map((c) => {
              const isActive = c._id === activeConversationId;
              return (
                <div
                  key={c._id}
                  onClick={() => {
                    onSelectConversation(c._id);
                    onCloseMobile?.();
                  }}
                  className={`group relative flex items-start gap-2.5 p-3 rounded-xl transition-all cursor-pointer border ${
                    isActive
                      ? 'bg-white border-brand-300 shadow-xs ring-1 ring-brand-400/20'
                      : 'bg-transparent border-transparent hover:bg-white hover:border-slate-200'
                  }`}
                >
                  <MessageSquare
                    className={`w-4 h-4 mt-0.5 shrink-0 ${
                      isActive ? 'text-brand-600' : 'text-slate-400 group-hover:text-slate-600'
                    }`}
                  />

                  <div className="flex-1 min-w-0 pr-6">
                    <p
                      className={`text-xs font-semibold truncate ${
                        isActive ? 'text-brand-900' : 'text-slate-700 group-hover:text-slate-900'
                      }`}
                      title={c.title}
                    >
                      {c.title}
                    </p>

                    <div className="flex items-center gap-2 mt-1 text-[11px] text-slate-400">
                      <span>{c.messageCount} msg{c.messageCount === 1 ? '' : 's'}</span>
                      <span>•</span>
                      <span className="flex items-center gap-0.5">
                        <Clock className="w-3 h-3" />
                        {formatTimeAgo(c.lastInteractionAt || c.updatedAt)}
                      </span>
                    </div>
                  </div>

                  {/* Delete Conversation action button */}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setConversationToDelete(c);
                    }}
                    title="Delete Conversation"
                    className="absolute right-2 top-3 opacity-0 group-hover:opacity-100 p-1 rounded-md text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-opacity cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })
          )}
        </div>
      </aside>

      {/* Delete Confirmation Modal */}
      {conversationToDelete && (
        <div
          role="alertdialog"
          aria-modal="true"
          className="fixed inset-0 z-60 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-100"
        >
          <div
            className="bg-white rounded-2xl max-w-sm w-full shadow-2xl border border-slate-200 p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-10 h-10 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center border border-rose-100 mx-auto">
              <Trash2 className="w-5 h-5" />
            </div>

            <div className="text-center space-y-1">
              <h3 className="text-sm font-bold text-slate-900">Delete Conversation?</h3>
              <p className="text-xs text-slate-500 leading-relaxed">
                Are you sure you want to delete &ldquo;{conversationToDelete.title}&rdquo;? All
                messages in this session will be permanently deleted.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setConversationToDelete(null)}
                disabled={isDeleting}
                className="px-3 py-2 rounded-lg text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 transition-colors cursor-pointer"
              >
                Cancel
              </button>

              <button
                type="button"
                onClick={handleDeleteConfirm}
                disabled={isDeleting}
                className="px-3 py-2 rounded-lg text-xs font-semibold text-white bg-rose-600 hover:bg-rose-700 transition-colors cursor-pointer shadow-xs disabled:opacity-50"
              >
                {isDeleting ? 'Deleting...' : 'Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
