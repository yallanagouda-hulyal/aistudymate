import React, { useState, useEffect, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Layers,
  Search,
  Plus,
  Trash2,
  ArrowLeft,
  RotateCw,
  Bookmark,
  Edit3,
  History,
  Eye,
  AlertCircle,
  Loader2,
  Play,
  CheckCircle2,
} from 'lucide-react';
import { aiApi } from '../../services/aiApi';
import { documentApi } from '../../services/documentApi';
import {
  FlashcardItem,
  FlashcardDeckSummary,
} from '../../types/ai';
import { DocumentItem } from '../../types/document';
import { FlashcardGeneratorModal } from '../../components/flashcard/FlashcardGeneratorModal';
import { FlashcardEditModal } from '../../components/flashcard/FlashcardEditModal';
import { FlashcardReviewHistoryModal } from '../../components/flashcard/FlashcardReviewHistoryModal';
import { FlashcardViewer } from '../../components/flashcard/FlashcardViewer';
import { FlashcardStudySession } from '../../components/flashcard/FlashcardStudySession';

export const AIFlashcardsPage: React.FC = () => {
  const { deckName: routeDeckName } = useParams<{ deckName?: string }>();
  const navigate = useNavigate();

  // Primary Data State
  const [decks, setDecks] = useState<FlashcardDeckSummary[]>([]);
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [allCards, setAllCards] = useState<FlashcardItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Active Deck & View Mode
  const [selectedDeckName, setSelectedDeckName] = useState<string | null>(
    routeDeckName ? decodeURIComponent(routeDeckName) : null
  );
  const [activeStudyCards, setActiveStudyCards] = useState<FlashcardItem[] | null>(null);
  const [activeStudyDeckName, setActiveStudyDeckName] = useState<string>('');

  // Modals & Drawers
  const [showGeneratorModal, setShowGeneratorModal] = useState<boolean>(false);
  const [editingCard, setEditingCard] = useState<FlashcardItem | null>(null);
  const [historyCard, setHistoryCard] = useState<FlashcardItem | null>(null);
  const [previewCard, setPreviewCard] = useState<FlashcardItem | null>(null);
  const [deckToDelete, setDeckToDelete] = useState<string | null>(null);
  const [isDeletingDeck, setIsDeletingDeck] = useState<boolean>(false);

  // Search & Filtering State
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [docFilter, setDocFilter] = useState<string>('all');
  const [difficultyFilter, setDifficultyFilter] = useState<string>('all');
  const [stateFilter, setStateFilter] = useState<string>('all');
  const [bookmarkedOnly, setBookmarkedOnly] = useState<boolean>(false);

  // Load initial data
  const loadData = async () => {
    try {
      setLoading(true);
      setErrorMessage(null);

      const [decksRes, cardsRes, docsRes] = await Promise.all([
        aiApi.listFlashcardDecks(),
        aiApi.listFlashcards(),
        documentApi.listDocuments(),
      ]);

      setDecks(decksRes);
      setAllCards(cardsRes);
      setDocuments(docsRes);
    } catch (err: any) {
      console.error('Failed to load flashcards dashboard data:', err);
      setErrorMessage(
        err.response?.data?.error?.message ||
          'Failed to load flashcards. Please check your connection and try again.'
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  // Sync route param with selectedDeckName
  useEffect(() => {
    if (routeDeckName) {
      setSelectedDeckName(decodeURIComponent(routeDeckName));
    }
  }, [routeDeckName]);

  // Aggregate Metrics
  const metrics = useMemo(() => {
    const totalDecks = decks.length;
    let totalCards = 0;
    let dueCards = 0;
    let newCards = 0;
    let learningCards = 0;
    let reviewCards = 0;

    decks.forEach((d) => {
      totalCards += d.totalCards;
      dueCards += d.dueCards;
      newCards += d.newCards;
      learningCards += d.learningCards;
      reviewCards += d.reviewCards;
    });

    return { totalDecks, totalCards, dueCards, newCards, learningCards, reviewCards };
  }, [decks]);

  // Cards for the currently selected deck
  const deckCards = useMemo(() => {
    if (!selectedDeckName) return [];
    return allCards.filter((c) => c.deckName === selectedDeckName);
  }, [allCards, selectedDeckName]);

  // Filtered Decks (for library view)
  const filteredDecks = useMemo(() => {
    return decks.filter((deck) => {
      if (searchQuery.trim()) {
        const query = searchQuery.toLowerCase();
        const matchesName = deck.deckName.toLowerCase().includes(query);
        const matchesChapter = deck.chapter?.toLowerCase().includes(query);
        if (!matchesName && !matchesChapter) return false;
      }
      if (docFilter !== 'all') {
        const docId = typeof deck.documentId === 'object' ? (deck.documentId as any)?._id : deck.documentId;
        if (docId !== docFilter) return false;
      }
      return true;
    });
  }, [decks, searchQuery, docFilter]);

  // Filtered Cards (for deck detail view)
  const filteredDeckCards = useMemo(() => {
    return deckCards.filter((card) => {
      if (searchQuery.trim()) {
        const query = searchQuery.toLowerCase();
        const matchesQ = (card.frontQuestion || card.question || '').toLowerCase().includes(query);
        const matchesA = (card.backAnswer || card.answer || '').toLowerCase().includes(query);
        const matchesTopic = card.topic?.toLowerCase().includes(query);
        if (!matchesQ && !matchesA && !matchesTopic) return false;
      }
      if (difficultyFilter !== 'all' && card.difficulty !== difficultyFilter) {
        return false;
      }
      if (stateFilter !== 'all' && card.state !== stateFilter) {
        return false;
      }
      if (bookmarkedOnly && !card.isBookmarked) {
        return false;
      }
      return true;
    });
  }, [deckCards, searchQuery, difficultyFilter, stateFilter, bookmarkedOnly]);

  // Launch Study Session for a Deck
  const handleStartDeckStudy = (deck: string, dueOnly: boolean = false) => {
    const targetCards = allCards.filter((c) => c.deckName === deck);
    if (dueOnly) {
      const now = new Date();
      const due = targetCards.filter((c) => new Date(c.nextReviewDate) <= now);
      if (due.length === 0) {
        alert('All caught up! No cards currently due in this deck.');
        return;
      }
      setActiveStudyCards(due);
    } else {
      if (targetCards.length === 0) {
        alert('This deck contains no cards yet.');
        return;
      }
      setActiveStudyCards(targetCards);
    }
    setActiveStudyDeckName(deck);
  };

  // Launch Global Due Cards Study Session
  const handleStartAllDueStudy = async () => {
    try {
      const dueCards = await aiApi.getDueFlashcards({ limit: 50 });
      if (dueCards.length === 0) {
        alert('No flashcards are currently due for review across your decks!');
        return;
      }
      setActiveStudyCards(dueCards);
      setActiveStudyDeckName('Daily Due Revision');
    } catch (err) {
      console.error('Failed to load due cards:', err);
      alert('Failed to load due flashcards.');
    }
  };

  // Bookmark Toggle
  const handleToggleBookmark = async (cardId: string, currentBookmarked: boolean) => {
    try {
      const updated = await aiApi.updateFlashcard(cardId, {
        isBookmarked: !currentBookmarked,
      });

      setAllCards((prev) =>
        prev.map((c) => (c._id === cardId ? { ...c, isBookmarked: updated.isBookmarked } : c))
      );
    } catch (err) {
      console.error('Failed to toggle bookmark:', err);
    }
  };

  // Delete Card
  const handleDeleteCard = async (cardId: string) => {
    if (!window.confirm('Are you sure you want to delete this flashcard?')) return;
    try {
      await aiApi.deleteFlashcard(cardId);
      setAllCards((prev) => prev.filter((c) => c._id !== cardId));
      loadData();
    } catch (err) {
      console.error('Failed to delete flashcard:', err);
      alert('Failed to delete flashcard.');
    }
  };

  // Delete Deck
  const handleConfirmDeleteDeck = async () => {
    if (!deckToDelete) return;
    setIsDeletingDeck(true);
    try {
      await aiApi.deleteFlashcardDeck(deckToDelete);
      setDecks((prev) => prev.filter((d) => d.deckName !== deckToDelete));
      setAllCards((prev) => prev.filter((c) => c.deckName !== deckToDelete));
      if (selectedDeckName === deckToDelete) {
        setSelectedDeckName(null);
        navigate('/dashboard/flashcards');
      }
      setDeckToDelete(null);
    } catch (err) {
      console.error('Failed to delete deck:', err);
      alert('Failed to delete deck.');
    } finally {
      setIsDeletingDeck(false);
    }
  };

  // Loading State
  if (loading) {
    return (
      <div className="flex-1 bg-[#F8F7FC] flex items-center justify-center p-8 min-h-[500px]">
        <div className="text-center space-y-3">
          <Loader2 className="w-10 h-10 animate-spin text-brand-600 mx-auto" />
          <h3 className="text-base font-semibold text-slate-800">
            Loading Flashcard Decks...
          </h3>
          <p className="text-xs text-slate-500">
            Retrieving spaced repetition schedules and review logs.
          </p>
        </div>
      </div>
    );
  }

  // Active Study Session View Mode
  if (activeStudyCards !== null) {
    return (
      <div className="flex-1 bg-[#F8F7FC] p-4 sm:p-8 flex flex-col min-h-screen">
        <div className="max-w-4xl w-full mx-auto mb-4 flex items-center justify-between">
          <button
            type="button"
            onClick={() => {
              setActiveStudyCards(null);
              loadData(); // refresh review dates
            }}
            className="inline-flex items-center gap-2 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 bg-white hover:bg-slate-100 rounded-xl border border-slate-200 shadow-2xs transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Exit Study Session</span>
          </button>
          <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
            {activeStudyDeckName}
          </span>
        </div>

        <div className="flex-1 max-w-4xl w-full mx-auto">
          <FlashcardStudySession
            initialCards={activeStudyCards}
            deckName={activeStudyDeckName}
            onExit={() => {
              setActiveStudyCards(null);
              loadData();
            }}
          />
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 bg-[#F8F7FC] flex flex-col min-h-screen">
      {/* Top Banner & Statistics Bar */}
      <div className="bg-white border-b border-slate-200/90 px-6 sm:px-10 py-6">
        <div className="max-w-7xl mx-auto space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-brand-50 text-brand-700 border border-brand-200/60">
                  <Layers className="w-5 h-5" />
                </div>
                <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
                  AI Flashcards & Spaced Repetition
                </h1>
              </div>
              <p className="text-xs sm:text-sm text-slate-500">
                SuperMemo-2 (SM-2) active recall engine powered by Gemini grounding.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              {metrics.dueCards > 0 && (
                <button
                  type="button"
                  onClick={handleStartAllDueStudy}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-amber-600 hover:bg-amber-700 rounded-xl shadow-xs transition-colors cursor-pointer"
                >
                  <RotateCw className="w-3.5 h-3.5" />
                  <span>Review Due ({metrics.dueCards})</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => setShowGeneratorModal(true)}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-brand-600 hover:bg-brand-700 rounded-xl shadow-xs transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Create Flashcard Deck</span>
              </button>
            </div>
          </div>

          {/* Metric Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200/70">
              <span className="text-[11px] font-medium text-slate-500 uppercase tracking-wider">
                Decks
              </span>
              <p className="text-lg font-bold text-slate-900 mt-0.5">{metrics.totalDecks}</p>
            </div>
            <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200/70">
              <span className="text-[11px] font-medium text-slate-500 uppercase tracking-wider">
                Total Cards
              </span>
              <p className="text-lg font-bold text-slate-900 mt-0.5">{metrics.totalCards}</p>
            </div>
            <div className="p-3.5 bg-amber-50/70 rounded-xl border border-amber-200/70">
              <span className="text-[11px] font-semibold text-amber-700 uppercase tracking-wider">
                Due Today
              </span>
              <p className="text-lg font-bold text-amber-900 mt-0.5">{metrics.dueCards}</p>
            </div>
            <div className="p-3.5 bg-blue-50/70 rounded-xl border border-blue-200/70">
              <span className="text-[11px] font-semibold text-blue-700 uppercase tracking-wider">
                New
              </span>
              <p className="text-lg font-bold text-blue-900 mt-0.5">{metrics.newCards}</p>
            </div>
            <div className="p-3.5 bg-purple-50/70 rounded-xl border border-purple-200/70">
              <span className="text-[11px] font-semibold text-purple-700 uppercase tracking-wider">
                Learning
              </span>
              <p className="text-lg font-bold text-purple-900 mt-0.5">{metrics.learningCards}</p>
            </div>
            <div className="p-3.5 bg-emerald-50/70 rounded-xl border border-emerald-200/70">
              <span className="text-[11px] font-semibold text-emerald-700 uppercase tracking-wider">
                Mastered
              </span>
              <p className="text-lg font-bold text-emerald-900 mt-0.5">{metrics.reviewCards}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="max-w-7xl w-full mx-auto px-6 sm:px-10 py-6 flex-1 flex flex-col space-y-6">
        {/* Error message */}
        {errorMessage && (
          <div className="p-4 bg-rose-50 border border-rose-200 rounded-2xl flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
            <p className="text-xs text-rose-800">{errorMessage}</p>
          </div>
        )}

        {/* ======================================================== */}
        {/* VIEW A: DECK DETAIL VIEW                                 */}
        {/* ======================================================== */}
        {selectedDeckName ? (
          <div className="space-y-6">
            {/* Breadcrumb Navigation */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedDeckName(null);
                    navigate('/dashboard/flashcards');
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:text-slate-900 bg-white hover:bg-slate-100 rounded-xl border border-slate-200 shadow-2xs transition-colors cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>All Decks</span>
                </button>
                <div className="h-4 w-px bg-slate-300" />
                <div>
                  <h2 className="text-base sm:text-lg font-bold text-slate-900">
                    {selectedDeckName}
                  </h2>
                  <p className="text-xs text-slate-500">
                    {deckCards.length} {deckCards.length === 1 ? 'card' : 'cards'} in this deck
                  </p>
                </div>
              </div>

              {/* Deck Action Buttons */}
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleStartDeckStudy(selectedDeckName, true)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-amber-700 bg-amber-50 hover:bg-amber-100 border border-amber-200 rounded-xl transition-colors shadow-2xs cursor-pointer"
                >
                  <RotateCw className="w-3.5 h-3.5" />
                  <span>Review Due</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleStartDeckStudy(selectedDeckName, false)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-brand-600 hover:bg-brand-700 rounded-xl transition-colors shadow-xs cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span>Study All Cards</span>
                </button>
                <button
                  type="button"
                  onClick={() => setDeckToDelete(selectedDeckName)}
                  title="Delete Deck"
                  className="p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-xl border border-slate-200 transition-colors cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Filter Bar for Deck Cards */}
            <div className="bg-white p-4 rounded-2xl border border-slate-200/90 shadow-2xs flex flex-wrap items-center justify-between gap-3">
              <div className="flex-1 min-w-[200px] relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Search cards in this deck..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-9 pr-3 py-1.5 text-xs rounded-xl border border-slate-200 focus:outline-hidden focus:ring-2 focus:ring-brand-500"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2 text-xs">
                {/* Difficulty */}
                <select
                  value={difficultyFilter}
                  onChange={(e) => setDifficultyFilter(e.target.value)}
                  className="px-2.5 py-1.5 text-xs rounded-xl border border-slate-200 bg-white text-slate-700 focus:outline-hidden focus:ring-2 focus:ring-brand-500"
                >
                  <option value="all">All Difficulties</option>
                  <option value="easy">Easy</option>
                  <option value="medium">Medium</option>
                  <option value="hard">Hard</option>
                </select>

                {/* State */}
                <select
                  value={stateFilter}
                  onChange={(e) => setStateFilter(e.target.value)}
                  className="px-2.5 py-1.5 text-xs rounded-xl border border-slate-200 bg-white text-slate-700 focus:outline-hidden focus:ring-2 focus:ring-brand-500"
                >
                  <option value="all">All States</option>
                  <option value="new">New</option>
                  <option value="learning">Learning</option>
                  <option value="review">Review</option>
                </select>

                {/* Bookmarked Filter */}
                <button
                  type="button"
                  onClick={() => setBookmarkedOnly(!bookmarkedOnly)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                    bookmarkedOnly
                      ? 'bg-amber-50 border-amber-300 text-amber-700'
                      : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <Bookmark className={`w-3.5 h-3.5 ${bookmarkedOnly ? 'fill-amber-500' : ''}`} />
                  <span>Bookmarked</span>
                </button>
              </div>
            </div>

            {/* Cards List */}
            {filteredDeckCards.length === 0 ? (
              <div className="py-16 text-center space-y-3 bg-white rounded-2xl border border-slate-200/80">
                <Layers className="w-10 h-10 text-slate-300 mx-auto" />
                <h4 className="text-sm font-bold text-slate-800">No flashcards found</h4>
                <p className="text-xs text-slate-500 max-w-sm mx-auto">
                  Try adjusting your search query or filters.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {filteredDeckCards.map((card, idx) => (
                  <div
                    key={card._id}
                    className="p-5 rounded-2xl border border-slate-200/90 bg-white hover:border-brand-300 hover:shadow-xs transition-all flex flex-col justify-between space-y-4"
                  >
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className="text-[11px] font-bold text-slate-400">
                            #{idx + 1}
                          </span>
                          <span className="px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider bg-slate-100 text-slate-700 border border-slate-200">
                            {card.difficulty}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider border ${
                              card.state === 'review'
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                : card.state === 'learning'
                                ? 'bg-purple-50 text-purple-700 border-purple-200'
                                : 'bg-blue-50 text-blue-700 border-blue-200'
                            }`}
                          >
                            {card.state}
                          </span>
                        </div>

                        {/* Top action: Bookmark */}
                        <button
                          type="button"
                          onClick={() => handleToggleBookmark(card._id, card.isBookmarked)}
                          aria-label={card.isBookmarked ? 'Remove bookmark' : 'Bookmark card'}
                          className={`p-1 rounded-lg border transition-colors cursor-pointer ${
                            card.isBookmarked
                              ? 'bg-amber-50 border-amber-200 text-amber-600'
                              : 'bg-white border-slate-200 text-slate-400 hover:text-slate-600'
                          }`}
                        >
                          <Bookmark
                            className={`w-3.5 h-3.5 ${card.isBookmarked ? 'fill-amber-500' : ''}`}
                          />
                        </button>
                      </div>

                      {/* Question */}
                      <div className="space-y-1">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                          Question
                        </span>
                        <h4 className="text-xs font-semibold text-slate-900 leading-snug">
                          {card.frontQuestion || card.question}
                        </h4>
                      </div>

                      {/* Answer Preview */}
                      <div className="space-y-1 pt-2 border-t border-slate-100">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                          Answer
                        </span>
                        <p className="text-xs text-slate-700 leading-relaxed line-clamp-2">
                          {card.backAnswer || card.answer}
                        </p>
                      </div>
                    </div>

                    {/* Card Footer: Metadata and Actions */}
                    <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
                      <div className="flex items-center gap-2">
                        <span>Interval: {card.intervalDays}d</span>
                        <span>•</span>
                        <span>Next: {new Date(card.nextReviewDate).toLocaleDateString()}</span>
                      </div>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setPreviewCard(card)}
                          title="Interactive 3D Flip"
                          className="p-1.5 text-slate-500 hover:text-brand-600 hover:bg-brand-50 rounded-lg transition-colors cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setHistoryCard(card)}
                          title="Review History"
                          className="p-1.5 text-slate-500 hover:text-purple-600 hover:bg-purple-50 rounded-lg transition-colors cursor-pointer"
                        >
                          <History className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingCard(card)}
                          title="Edit Card"
                          className="p-1.5 text-slate-500 hover:text-brand-600 hover:bg-brand-50 rounded-lg transition-colors cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteCard(card._id)}
                          title="Delete Card"
                          className="p-1.5 text-slate-500 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : (
          /* ======================================================== */
          /* VIEW B: DECK LIBRARY OVERVIEW                            */
          /* ======================================================== */
          <div className="space-y-6">
            {/* Filter Bar */}
            <div className="bg-white p-4 rounded-2xl border border-slate-200/90 shadow-2xs flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
              <div className="flex-1 relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Search decks by title or chapter..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-hidden focus:ring-2 focus:ring-brand-500"
                />
              </div>

              <div className="flex items-center gap-2">
                <select
                  value={docFilter}
                  onChange={(e) => setDocFilter(e.target.value)}
                  className="px-3 py-2 text-xs rounded-xl border border-slate-200 bg-white text-slate-700 focus:outline-hidden focus:ring-2 focus:ring-brand-500"
                >
                  <option value="all">All Documents</option>
                  {documents.map((d) => (
                    <option key={d._id} value={d._id}>
                      {d.originalFileName}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Decks Grid */}
            {filteredDecks.length === 0 ? (
              <div className="py-20 text-center space-y-4 bg-white rounded-3xl border border-slate-200/90 shadow-2xs max-w-lg mx-auto">
                <div className="w-14 h-14 rounded-2xl bg-brand-50 text-brand-600 flex items-center justify-center mx-auto border border-brand-200/60">
                  <Layers className="w-7 h-7" />
                </div>
                <div className="space-y-1">
                  <h3 className="text-base font-bold text-slate-900">
                    No Flashcard Decks Yet
                  </h3>
                  <p className="text-xs text-slate-500 max-w-sm mx-auto leading-relaxed">
                    Generate an instant active recall flashcard deck from your uploaded study materials.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowGeneratorModal(true)}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-brand-600 hover:bg-brand-700 rounded-xl shadow-xs transition-colors cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Generate Your First Deck</span>
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {filteredDecks.map((deck) => {
                  const hasDue = deck.dueCards > 0;
                  return (
                    <div
                      key={deck._id}
                      className="p-5 bg-white rounded-2xl border border-slate-200/90 hover:border-brand-300 hover:shadow-xs transition-all flex flex-col justify-between space-y-4"
                    >
                      <div className="space-y-3">
                        <div className="flex items-center justify-between">
                          <span className="px-2.5 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider bg-brand-50 text-brand-700 border border-brand-200/70">
                            {deck.totalCards} Cards
                          </span>

                          {hasDue ? (
                            <span className="px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider bg-amber-50 text-amber-700 border border-amber-200 flex items-center gap-1">
                              <RotateCw className="w-2.5 h-2.5" />
                              {deck.dueCards} Due
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 flex items-center gap-1">
                              <CheckCircle2 className="w-2.5 h-2.5" />
                              Up to Date
                            </span>
                          )}
                        </div>

                        <div>
                          <h3
                            onClick={() => {
                              setSelectedDeckName(deck.deckName);
                              navigate(`/dashboard/flashcards/${encodeURIComponent(deck.deckName)}`);
                            }}
                            className="text-sm font-bold text-slate-900 leading-snug hover:text-brand-600 transition-colors cursor-pointer line-clamp-2"
                          >
                            {deck.deckName}
                          </h3>
                          {deck.chapter && (
                            <p className="text-xs text-slate-500 mt-1 truncate">
                              Chapter: {deck.chapter}
                            </p>
                          )}
                        </div>

                        {/* Progress Bar (New, Learning, Review) */}
                        <div className="space-y-1 pt-1">
                          <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden flex">
                            <div
                              style={{ width: `${(deck.reviewCards / deck.totalCards) * 100}%` }}
                              className="bg-emerald-500 h-full"
                              title={`Review: ${deck.reviewCards}`}
                            />
                            <div
                              style={{ width: `${(deck.learningCards / deck.totalCards) * 100}%` }}
                              className="bg-purple-500 h-full"
                              title={`Learning: ${deck.learningCards}`}
                            />
                            <div
                              style={{ width: `${(deck.newCards / deck.totalCards) * 100}%` }}
                              className="bg-blue-400 h-full"
                              title={`New: ${deck.newCards}`}
                            />
                          </div>
                          <div className="flex items-center justify-between text-[10px] text-slate-400">
                            <span>{deck.newCards} new</span>
                            <span>{deck.learningCards} learning</span>
                            <span>{deck.reviewCards} mastered</span>
                          </div>
                        </div>
                      </div>

                      {/* Card Actions */}
                      <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedDeckName(deck.deckName);
                            navigate(`/dashboard/flashcards/${encodeURIComponent(deck.deckName)}`);
                          }}
                          className="text-xs font-semibold text-slate-600 hover:text-slate-900 transition-colors cursor-pointer"
                        >
                          View Deck
                        </button>

                        <div className="flex items-center gap-2">
                          {hasDue && (
                            <button
                              type="button"
                              onClick={() => handleStartDeckStudy(deck.deckName, true)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-amber-700 bg-amber-50 hover:bg-amber-100 border border-amber-200 rounded-lg transition-colors cursor-pointer"
                            >
                              <RotateCw className="w-3 h-3" />
                              <span>Due</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handleStartDeckStudy(deck.deckName, false)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-brand-600 hover:bg-brand-700 rounded-lg transition-colors shadow-2xs cursor-pointer"
                          >
                            <Play className="w-3 h-3 fill-current" />
                            <span>Study</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {/* ======================================================== */}
      {/* MODALS & DRAWERS                                         */}
      {/* ======================================================== */}

      {/* Generator Modal */}
      {showGeneratorModal && (
        <FlashcardGeneratorModal
          documents={documents}
          preselectedDeckName={selectedDeckName || undefined}
          isOpen={showGeneratorModal}
          onClose={() => setShowGeneratorModal(false)}
          onSuccess={(newDeck) => {
            loadData();
            setSelectedDeckName(newDeck);
          }}
        />
      )}

      {/* Edit Card Modal */}
      {editingCard && (
        <FlashcardEditModal
          card={editingCard}
          isOpen={Boolean(editingCard)}
          onClose={() => setEditingCard(null)}
          onSave={(updated) => {
            setAllCards((prev) => prev.map((c) => (c._id === updated._id ? updated : c)));
            setEditingCard(null);
          }}
        />
      )}

      {/* Review History Modal */}
      {historyCard && (
        <FlashcardReviewHistoryModal
          card={historyCard}
          isOpen={Boolean(historyCard)}
          onClose={() => setHistoryCard(null)}
        />
      )}

      {/* 3D Flip Preview Modal */}
      {previewCard && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div className="relative w-full max-w-2xl bg-transparent">
            <div className="flex justify-end mb-2">
              <button
                type="button"
                onClick={() => setPreviewCard(null)}
                className="px-3 py-1.5 bg-slate-800 text-white rounded-lg text-xs font-semibold hover:bg-slate-700 transition-colors"
              >
                Close Preview
              </button>
            </div>
            <FlashcardViewer
              flashcard={previewCard}
              onToggleBookmark={(cardId, isBookmarked) => {
                handleToggleBookmark(cardId, isBookmarked);
                setPreviewCard((prev) => (prev ? { ...prev, isBookmarked: !isBookmarked } : null));
              }}
            />
          </div>
        </div>
      )}

      {/* Delete Deck Confirmation Modal */}
      {deckToDelete && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white rounded-2xl shadow-xl border border-slate-200 p-6 max-w-md w-full space-y-4">
            <div className="flex items-center gap-3 text-rose-600">
              <div className="p-2 rounded-xl bg-rose-100">
                <Trash2 className="w-5 h-5" />
              </div>
              <h3 className="text-base font-bold text-slate-900">Delete Deck</h3>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Are you sure you want to delete <strong className="text-slate-900">{deckToDelete}</strong> and all of its flashcards and review history? This action cannot be undone.
            </p>
            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                disabled={isDeletingDeck}
                onClick={() => setDeckToDelete(null)}
                className="px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 rounded-xl transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isDeletingDeck}
                onClick={handleConfirmDeleteDeck}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-700 rounded-xl transition-colors shadow-xs disabled:opacity-50"
              >
                {isDeletingDeck ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Deleting...</span>
                  </>
                ) : (
                  <span>Delete Deck</span>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
