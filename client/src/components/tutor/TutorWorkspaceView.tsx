import React, { useState, useEffect, useRef } from 'react';
import { tutorApi } from '../../services/tutorApi';
import { TutorConversation, TutorMessage } from '../../types/tutor';
import { DocumentItem, PageMetadata } from '../../types/document';
import { TutorConversationSidebar } from './TutorConversationSidebar';
import { TutorChatWindow } from './TutorChatWindow';
import { PDFReader } from '../workspace/PDFReader';

export interface TutorWorkspaceViewProps {
  document: DocumentItem;
  pdfBlobUrl: string | null;
  loadingPdfPreview: boolean;
  pdfPreviewError: string | null;
  readerCurrentPage: number;
  onPageChange: (pageNumber: number) => void;
  onDownloadOriginal: () => void;
  pageMetadata?: PageMetadata[];
  onOpenPdfPage?: (pageNumber: number) => void;
}

export const TutorWorkspaceView: React.FC<TutorWorkspaceViewProps> = ({
  document: doc,
  pdfBlobUrl,
  loadingPdfPreview,
  pdfPreviewError,
  readerCurrentPage,
  onPageChange,
  onDownloadOriginal,
  pageMetadata,
  onOpenPdfPage,
}) => {
  // Conversation state
  const [conversations, setConversations] = useState<TutorConversation[]>([]);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [activeConversation, setActiveConversation] = useState<TutorConversation | null>(null);
  const [messages, setMessages] = useState<TutorMessage[]>([]);

  // Loading states
  const [loadingMessages, setLoadingMessages] = useState<boolean>(false);
  const [isCreatingConversation, setIsCreatingConversation] = useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const lastFailedMessageRef = useRef<string | null>(null);

  // UI responsive states
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState<boolean>(false);
  const [showPdfSplit, setShowPdfSplit] = useState<boolean>(true);

  // Load conversations when document changes
  useEffect(() => {
    let isMounted = true;

    const loadConversations = async () => {
      try {
        const list = await tutorApi.listConversations(doc._id);
        if (!isMounted) return;

        setConversations(list);

        if (list.length > 0) {
          // Select most recently active conversation
          setActiveConversationId(list[0]._id);
        } else {
          // Auto-create initial conversation for this document
          try {
            const newConv = await tutorApi.createConversation({
              documentId: doc._id,
              title: `Study Session: ${doc.originalFileName}`,
            });
            if (!isMounted) return;
            setConversations([newConv]);
            setActiveConversationId(newConv._id);
          } catch (createErr) {
            console.error('Failed to auto-create tutor conversation:', createErr);
          }
        }
      } catch (err) {
        console.error('Failed to load tutor conversations:', err);
      }
    };

    loadConversations();

    return () => {
      isMounted = false;
    };
  }, [doc._id]);

  // Load messages when activeConversationId changes
  useEffect(() => {
    if (!activeConversationId) {
      setActiveConversation(null);
      setMessages([]);
      return;
    }

    let isMounted = true;

    const loadMessages = async () => {
      try {
        setLoadingMessages(true);
        setSubmitError(null);
        const { conversation, messages: history } = await tutorApi.getConversation(
          activeConversationId
        );
        if (!isMounted) return;

        setActiveConversation(conversation);
        setMessages(history);
      } catch (err) {
        console.error('Failed to load conversation history:', err);
        if (isMounted) {
          setSubmitError('Failed to load conversation messages.');
        }
      } finally {
        if (isMounted) setLoadingMessages(false);
      }
    };

    loadMessages();

    return () => {
      isMounted = false;
    };
  }, [activeConversationId]);

  // Handle starting a new conversation
  const handleCreateNewConversation = async () => {
    try {
      setIsCreatingConversation(true);
      const newConv = await tutorApi.createConversation({
        documentId: doc._id,
        title: `Study Session: ${doc.originalFileName}`,
      });
      setConversations((prev) => [newConv, ...prev]);
      setActiveConversationId(newConv._id);
    } catch (err: any) {
      console.error('Failed to create new conversation:', err);
      alert(err.message || 'Failed to create new conversation.');
    } finally {
      setIsCreatingConversation(false);
    }
  };

  // Handle deleting a conversation
  const handleDeleteConversation = async (convId: string) => {
    await tutorApi.deleteConversation(convId);
    setConversations((prev) => {
      const remaining = prev.filter((c) => c._id !== convId);
      if (activeConversationId === convId) {
        setActiveConversationId(remaining.length > 0 ? remaining[0]._id : null);
      }
      return remaining;
    });
  };

  // Handle sending a message
  const handleSendMessage = async (content: string) => {
    if (!activeConversationId || isSubmitting) return;

    // Optimistically create temporary user message
    const tempUserMessage: TutorMessage = {
      _id: `temp-${Date.now()}`,
      conversationId: activeConversationId,
      studentId: '',
      role: 'user',
      content,
      citedPages: [],
      retrievedPageReferences: [],
      confidence: 'high',
      grounded: true,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    setMessages((prev) => [...prev, tempUserMessage]);
    setIsSubmitting(true);
    setSubmitError(null);
    lastFailedMessageRef.current = null;

    try {
      const result = await tutorApi.sendMessage(activeConversationId, content);

      // Replace temp message with server returned messages
      setMessages((prev) => {
        const withoutTemp = prev.filter((m) => m._id !== tempUserMessage._id);
        return [...withoutTemp, result.userMessage, result.assistantMessage];
      });

      // Update message count in conversation sidebar list
      setConversations((prev) =>
        prev.map((c) =>
          c._id === activeConversationId
            ? {
                ...c,
                messageCount: c.messageCount + 2,
                lastInteractionAt: new Date().toISOString(),
                // Update title if it was first message
                title:
                  c.title.startsWith('Study Session:') && content.length > 0
                    ? content.length > 45
                      ? `${content.slice(0, 42)}...`
                      : content
                    : c.title,
              }
            : c
        )
      );
    } catch (err: any) {
      console.error('Send message error:', err);
      lastFailedMessageRef.current = content;
      setSubmitError(
        err.message || 'Failed to get a response from AI Tutor. Please try again.'
      );
      // Remove the optimistic message so it doesn't stay in failed limbo
      setMessages((prev) => prev.filter((m) => m._id !== tempUserMessage._id));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRetryLastMessage = () => {
    if (lastFailedMessageRef.current) {
      handleSendMessage(lastFailedMessageRef.current);
    }
  };

  // Jump to specific PDF page and ensure PDF panel is visible
  const handleCitationPageClick = (pageNumber: number) => {
    onPageChange(pageNumber);
    setShowPdfSplit(true);
    if (onOpenPdfPage) {
      onOpenPdfPage(pageNumber);
    }
  };

  return (
    <div className="flex-1 flex overflow-hidden bg-white">
      {/* 1. Conversations Sidebar */}
      <TutorConversationSidebar
        conversations={conversations}
        activeConversationId={activeConversationId}
        onSelectConversation={setActiveConversationId}
        onCreateConversation={handleCreateNewConversation}
        onDeleteConversation={handleDeleteConversation}
        isCreating={isCreatingConversation}
        isOpenMobile={isMobileSidebarOpen}
        onCloseMobile={() => setIsMobileSidebarOpen(false)}
      />

      {/* 2. Main Chat Area + Split Screen PDF */}
      <div className="flex-1 flex flex-col lg:flex-row overflow-hidden min-w-0">
        {/* Chat Window */}
        <div className={`flex-1 flex flex-col overflow-hidden min-w-0 ${showPdfSplit ? 'lg:w-1/2' : 'w-full'}`}>
          <TutorChatWindow
            conversation={activeConversation}
            messages={messages}
            loadingMessages={loadingMessages}
            isSubmitting={isSubmitting}
            submitError={submitError}
            onSendMessage={handleSendMessage}
            onRetryLastMessage={lastFailedMessageRef.current ? handleRetryLastMessage : undefined}
            onOpenPdfPage={handleCitationPageClick}
            documentTitle={doc.originalFileName}
            onToggleSidebarMobile={() => setIsMobileSidebarOpen(true)}
            onTogglePdfPreview={() => setShowPdfSplit((prev) => !prev)}
            showPdfPreviewToggle={true}
            isPdfPreviewOpen={showPdfSplit}
          />
        </div>

        {/* PDF Reader (Split-screen on desktop/tablet) */}
        {showPdfSplit && (
          <div className="hidden lg:flex lg:w-1/2 border-l border-slate-200 flex-col overflow-hidden bg-slate-100">
            <PDFReader
              document={doc}
              pdfBlobUrl={pdfBlobUrl}
              loading={loadingPdfPreview}
              error={pdfPreviewError}
              currentPage={readerCurrentPage}
              onPageChange={onPageChange}
              onDownload={onDownloadOriginal}
              pageMetadata={pageMetadata}
            />
          </div>
        )}
      </div>
    </div>
  );
};
