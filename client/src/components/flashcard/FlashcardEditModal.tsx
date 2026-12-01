import React, { useState, useEffect } from 'react';
import { X, Save, Edit3, AlertCircle, Loader2 } from 'lucide-react';
import { FlashcardItem } from '../../types/ai';
import { aiApi } from '../../services/aiApi';

export interface FlashcardEditModalProps {
  card: FlashcardItem | null;
  isOpen: boolean;
  onClose: () => void;
  onSave: (updatedCard: FlashcardItem) => void;
}

export const FlashcardEditModal: React.FC<FlashcardEditModalProps> = ({
  card,
  isOpen,
  onClose,
  onSave,
}) => {
  const [frontQuestion, setFrontQuestion] = useState<string>('');
  const [backAnswer, setBackAnswer] = useState<string>('');
  const [explanation, setExplanation] = useState<string>('');
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (card) {
      setFrontQuestion(card.frontQuestion || card.question || '');
      setBackAnswer(card.backAnswer || card.answer || '');
      setExplanation(card.explanation || '');
      setErrorMessage(null);
    }
  }, [card]);

  if (!isOpen || !card) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!frontQuestion.trim() || !backAnswer.trim()) {
      setErrorMessage('Front question and back answer cannot be empty.');
      return;
    }

    setIsSaving(true);
    setErrorMessage(null);

    try {
      const updated = await aiApi.updateFlashcard(card._id, {
        frontQuestion: frontQuestion.trim(),
        backAnswer: backAnswer.trim(),
        explanation: explanation.trim() || undefined,
      });

      onSave(updated);
      onClose();
    } catch (err: any) {
      console.error('Failed to update flashcard:', err);
      setErrorMessage(
        err.response?.data?.error?.message ||
          err.message ||
          'Failed to update flashcard. Please try again.'
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150"
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-card-modal-title"
    >
      <div className="relative w-full max-w-lg bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-brand-100 text-brand-700">
              <Edit3 className="w-5 h-5" />
            </div>
            <div>
              <h3 id="edit-card-modal-title" className="text-base font-bold text-slate-900">
                Edit Flashcard
              </h3>
              <p className="text-xs text-slate-500">
                {card.deckName} • {card.difficulty.toUpperCase()}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSaving}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-200/60 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form id="edit-card-form" onSubmit={handleSubmit} className="p-6 overflow-y-auto space-y-4 flex-1">
          {errorMessage && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl flex items-start gap-2.5 text-xs text-rose-700">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMessage}</span>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Front Question <span className="text-rose-500">*</span>
            </label>
            <textarea
              rows={3}
              value={frontQuestion}
              onChange={(e) => setFrontQuestion(e.target.value)}
              required
              className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-hidden focus:ring-2 focus:ring-brand-500 leading-relaxed"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Back Answer <span className="text-rose-500">*</span>
            </label>
            <textarea
              rows={3}
              value={backAnswer}
              onChange={(e) => setBackAnswer(e.target.value)}
              required
              className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-hidden focus:ring-2 focus:ring-brand-500 leading-relaxed"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Detailed Explanation (Optional)
            </label>
            <textarea
              rows={3}
              value={explanation}
              onChange={(e) => setExplanation(e.target.value)}
              placeholder="Provide background context or memory aid..."
              className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-hidden focus:ring-2 focus:ring-brand-500 leading-relaxed"
            />
          </div>
        </form>

        {/* Footer */}
        <div className="px-6 py-3.5 border-t border-slate-100 bg-slate-50 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            disabled={isSaving}
            className="px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-200/60 rounded-xl transition-colors"
          >
            Cancel
          </button>
          <button
            type="submit"
            form="edit-card-form"
            disabled={isSaving}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-brand-600 hover:bg-brand-700 rounded-xl transition-colors shadow-xs disabled:opacity-50 cursor-pointer"
          >
            {isSaving ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>Saving...</span>
              </>
            ) : (
              <>
                <Save className="w-3.5 h-3.5" />
                <span>Save Changes</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
