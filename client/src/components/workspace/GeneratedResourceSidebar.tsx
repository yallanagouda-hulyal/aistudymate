import React, { useState } from 'react';
import { FileText, BookOpen, Sparkles, Search } from 'lucide-react';

export interface ResourceListItem {
  id: string;
  title: string;
  typeLabel: string;
  createdAt: string;
  citedPageCount: number;
}

export interface GeneratedResourceSidebarProps {
  resourceKind: 'notes' | 'summaries';
  items: ResourceListItem[];
  selectedId: string | null;
  loading: boolean;
  isGenerating?: boolean;
  onSelect: (id: string) => void;
  onQuickCreate: () => void;
  formatDate: (dateString?: string) => string;
}

export const GeneratedResourceSidebar: React.FC<GeneratedResourceSidebarProps> = ({
  resourceKind,
  items,
  selectedId,
  loading,
  isGenerating = false,
  onSelect,
  onQuickCreate,
  formatDate,
}) => {
  const [filterQuery, setFilterQuery] = useState('');

  const filteredItems = filterQuery.trim()
    ? items.filter(
        (item) =>
          item.title.toLowerCase().includes(filterQuery.toLowerCase().trim()) ||
          item.typeLabel.toLowerCase().includes(filterQuery.toLowerCase().trim())
      )
    : items;

  const isNotes = resourceKind === 'notes';
  const headerLabel = isNotes ? 'Generated Notes' : 'Generated Summaries';
  const Icon = isNotes ? FileText : BookOpen;

  return (
    <aside className="w-full lg:w-[270px] xl:w-[290px] shrink-0 bg-slate-50/70 border-b lg:border-b-0 lg:border-r border-slate-200/90 flex flex-col max-h-[260px] lg:max-h-none lg:h-full">
      {/* Sidebar Header */}
      <div className="px-4 py-3 border-b border-slate-200/80 flex items-center justify-between gap-2 shrink-0 bg-white/60">
        <div className="flex items-center gap-2">
          <Icon className="w-3.5 h-3.5 text-brand-600" />
          <span className="text-xs font-semibold text-slate-800">{headerLabel}</span>
        </div>
        <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-600 border border-slate-200/80">
          {items.length}
        </span>
      </div>

      {/* Optional Filter Input when > 3 items */}
      {items.length > 3 && (
        <div className="px-3 pt-2.5 pb-1 shrink-0">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={filterQuery}
              onChange={(e) => setFilterQuery(e.target.value)}
              placeholder={`Filter ${resourceKind}...`}
              className="w-full pl-8 pr-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs text-slate-700 placeholder:text-slate-400 focus:outline-none focus:border-brand-500"
            />
          </div>
        </div>
      )}

      {/* Content Area: Skeleton, Empty State, or Resource List */}
      {loading ? (
        <div className="p-3 space-y-2.5 flex-1 overflow-y-auto">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="p-3 rounded-xl bg-white border border-slate-200/70 space-y-2 animate-pulse"
            >
              <div className="h-3.5 bg-slate-200 rounded w-4/5" />
              <div className="flex items-center gap-2">
                <div className="h-2.5 bg-slate-100 rounded w-16" />
                <div className="h-2.5 bg-slate-100 rounded w-20" />
              </div>
            </div>
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="p-5 text-center my-auto space-y-2.5">
          <div className="w-9 h-9 rounded-xl bg-brand-50 border border-brand-200/70 text-brand-600 flex items-center justify-center mx-auto">
            <Icon className="w-4 h-4" />
          </div>
          <div className="space-y-1">
            <p className="text-xs font-semibold text-slate-800">
              {isNotes ? 'No notes generated yet' : 'No summaries generated yet'}
            </p>
            <p className="text-[11px] text-slate-500 leading-relaxed">
              {isNotes
                ? 'Generate structured study notes grounded in your PDF pages.'
                : 'Synthesize concise executive summaries and key takeaways.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onQuickCreate}
            disabled={isGenerating}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-brand-700 bg-brand-50 hover:bg-brand-100 border border-brand-200/80 transition-colors cursor-pointer disabled:opacity-50"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>{isNotes ? 'Generate Detailed Notes' : 'Generate Summary'}</span>
          </button>
        </div>
      ) : (
        <div className="p-2.5 space-y-1.5 overflow-y-auto flex-1">
          {filteredItems.map((item) => {
            const isSelected = selectedId === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelect(item.id)}
                className={`w-full text-left p-2.5 rounded-xl border transition-all cursor-pointer relative group ${
                  isSelected
                    ? 'bg-white border-brand-300 shadow-2xs ring-1 ring-brand-500/10'
                    : 'bg-transparent border-transparent hover:bg-white/80 hover:border-slate-200/80'
                }`}
              >
                {isSelected && (
                  <span className="absolute left-0 top-2.5 bottom-2.5 w-1 rounded-r-full bg-brand-600" />
                )}

                <div className="pl-1.5 space-y-1.5">
                  <p
                    className={`text-xs leading-snug line-clamp-2 ${
                      isSelected
                        ? 'font-semibold text-slate-900'
                        : 'font-medium text-slate-700 group-hover:text-slate-900'
                    }`}
                  >
                    {item.title}
                  </p>

                  <div className="flex flex-wrap items-center gap-1.5 text-[10px] text-slate-500">
                    <span
                      className={`px-1.5 py-0.2 rounded font-semibold capitalize border ${
                        isSelected
                          ? 'bg-brand-50 text-brand-700 border-brand-200/80'
                          : 'bg-white text-slate-600 border-slate-200/80'
                      }`}
                    >
                      {item.typeLabel.replace(/_/g, ' ')}
                    </span>
                    <span className="text-slate-300">•</span>
                    <span>{formatDate(item.createdAt)}</span>
                    {item.citedPageCount > 0 && (
                      <>
                        <span className="text-slate-300">•</span>
                        <span>{item.citedPageCount}p</span>
                      </>
                    )}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </aside>
  );
};
