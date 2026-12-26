import { useMemo, useState } from 'react';
import { ArrowLeft, Search, Trash2 } from 'lucide-react';
import { ROLES } from '../data/catalog';
import type { EducationRole, LibraryItem, LibraryItemType } from '../types';
import {
  filterLibraryItems,
  formatRelativeDate,
  formatResourceToMarkdown,
  getLanguageByCode,
} from '../utils/eduLogic';
import { downloadTextFile, slugifyFilename } from '../utils/media';
import { ResourceViewer } from './ResourceViewer';

interface LibraryViewProps {
  items: LibraryItem[];
  onDeleteItem: (id: string) => void;
  getAudioStatus: (id: string) => 'idle' | 'loading' | 'playing' | 'paused';
  onPlayAudio: (text: string, id: string, languageCode: string) => void;
  onPauseAudio: () => void;
  onStopAudio: () => void;
  onOpenStudio: () => void;
}

const TYPE_FILTERS: Array<{ id: LibraryItemType | 'all'; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'explanation', label: 'Explanations' },
  { id: 'quiz', label: 'Quizzes' },
  { id: 'lesson_plan', label: 'Lesson Plans' },
  { id: 'lecture_notes', label: 'Notes' },
  { id: 'worksheet', label: 'Worksheets' },
  { id: 'question_paper', label: 'Exams' },
  { id: 'research_brief', label: 'Research' },
];

export function LibraryView({
  items,
  onDeleteItem,
  getAudioStatus,
  onPlayAudio,
  onPauseAudio,
  onStopAudio,
  onOpenStudio,
}: LibraryViewProps) {
  const [query, setQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<LibraryItemType | 'all'>('all');
  const [roleFilter, setRoleFilter] = useState<EducationRole | 'all'>('all');
  const [selectedId, setSelectedId] = useState<string | null>(items[0]?.id ?? null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const filtered = useMemo(
    () => filterLibraryItems(items, { query, type: typeFilter, role: roleFilter }),
    [items, query, typeFilter, roleFilter]
  );

  const selectedItem = filtered.find((i) => i.id === selectedId) ?? null;

  const handleCopy = async (item: LibraryItem) => {
    const md = formatResourceToMarkdown({
      title: item.title,
      type: item.type,
      subject: item.subject,
      role: item.role,
      summary: item.summary,
      markdown: item.markdown,
      resource: item.resource,
    });
    try {
      await navigator.clipboard.writeText(md);
      setCopiedId(item.id);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // Clipboard fallback ignored
    }
  };

  const handleDownload = (item: LibraryItem) => {
    const md = formatResourceToMarkdown({
      title: item.title,
      type: item.type,
      subject: item.subject,
      role: item.role,
      summary: item.summary,
      markdown: item.markdown,
      resource: item.resource,
    });
    downloadTextFile(`${slugifyFilename(item.title)}.md`, md);
  };

  return (
    <div className="mx-auto w-full max-w-[1360px] px-4 py-6 sm:px-8 sm:py-8 space-y-6">
      {/* Header row */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#DFE4EE] pb-5 dark:border-[#1E2D4A]">
        <div>
          <h1 className="font-display text-3xl font-semibold text-[#0F172A] dark:text-[#F8FAFC] tracking-tight">
            Saved Library
          </h1>
          <p className="mt-1.5 text-sm text-[#475569] dark:text-[#94A3B8]">
            Your saved explanations, interactive quizzes, lesson plans, and web-grounded notes—stored on this device.
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenStudio}
          className="whitespace-nowrap rounded-xl bg-gradient-to-r from-[#1E3A8A] to-[#2563EB] px-4 py-2 text-sm font-medium text-white hover:from-[#1D4ED8] hover:to-[#3B82F6] transition-all cursor-pointer"
        >
          Create Resource
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div
          role="group"
          aria-label="Filter library by type"
          className="flex flex-wrap items-center gap-1 rounded-xl border border-[#DFE4EE] bg-[#EDF1F7] p-1 dark:border-[#1E2D4A] dark:bg-[#0B1120]"
        >
          {TYPE_FILTERS.map((f) => {
            const active = typeFilter === f.id;
            return (
              <button
                key={f.id}
                type="button"
                onClick={() => setTypeFilter(f.id)}
                aria-pressed={active}
                className={`whitespace-nowrap rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                  active
                    ? 'bg-white text-[#0F172A] shadow-xs dark:bg-[#16233E] dark:text-[#93C5FD]'
                    : 'text-[#475569] hover:text-[#0F172A] dark:text-[#94A3B8] dark:hover:text-white'
                }`}
              >
                {f.label}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 sm:flex-none">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B] dark:text-[#94A3B8]"
            />
            <label htmlFor="library-search" className="sr-only">
              Search saved library
            </label>
            <input
              id="library-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search titles or subjects…"
              className="w-full sm:w-64 rounded-lg border border-[#C6D0E1] bg-white py-2 pl-9 pr-3 text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#2563EB] dark:border-[#243554] dark:bg-[#0E1628] dark:text-[#F1F5F9] dark:placeholder:text-[#64748B]"
            />
          </div>

          <label className="flex items-center gap-2 text-xs font-medium text-[#475569] dark:text-[#94A3B8]">
            <span className="sr-only">Filter by education level</span>
            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value as EducationRole | 'all')}
              className="rounded-lg border border-[#C6D0E1] bg-white pl-3 pr-8 py-2 text-sm text-[#0F172A] dark:border-[#243554] dark:bg-[#0E1628] dark:text-[#F1F5F9]"
            >
              <option value="all">All levels</option>
              {ROLES.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.shortLabel}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>

      {/* Master-detail split */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#C6D0E1] bg-white/70 p-10 text-center dark:border-[#1E2D4A] dark:bg-[#0E1628]/70">
          <p className="text-base font-medium text-[#0F172A] dark:text-[#F8FAFC]">
            No matching items found
          </p>
          <p className="mt-1.5 text-sm text-[#475569] dark:text-[#94A3B8]">
            Try clearing your search or filters, or save answers from Chat, Smart Search, Voice Assistant, and Studio.
          </p>
        </div>
      ) : (
        <div className="grid items-start gap-6 lg:grid-cols-[340px_minmax(0,1fr)]">
          {/* Item list */}
          <ul
            aria-label="Library items"
            className={`${selectedItem ? 'hidden lg:block' : 'block'} space-y-2.5`}
          >
            {filtered.map((item) => {
              const active = selectedItem?.id === item.id;
              return (
                <li
                  key={item.id}
                  className={`rounded-xl border transition-colors ${
                    active
                      ? 'border-[#1D4ED8] bg-[#EFF6FF]/70 dark:border-[#60A5FA] dark:bg-[#16233E]'
                      : 'border-[#DFE4EE] bg-white hover:bg-[#F4F6FA] dark:border-[#1E2D4A] dark:bg-[#0E1628] dark:hover:bg-[#131E35]'
                  }`}
                >
                  <div className="flex items-start gap-2 p-4">
                    <button
                      type="button"
                      onClick={() => setSelectedId(item.id)}
                      aria-current={active ? 'true' : undefined}
                      className="min-w-0 flex-1 text-left cursor-pointer"
                    >
                      <p className="text-[11px] font-medium text-[#64748B] dark:text-[#94A3B8] capitalize">
                        {item.subject}
                        <span className="mx-1.5" aria-hidden="true">·</span>
                        {item.type.replace('_', ' ')}
                        {item.isSample && (
                          <>
                            <span className="mx-1.5" aria-hidden="true">·</span>
                            Sample
                          </>
                        )}
                      </p>
                      <h2 className="mt-1 text-sm font-semibold text-[#0F172A] dark:text-[#F8FAFC] leading-snug">
                        {item.title}
                      </h2>
                      <p className="mt-1 line-clamp-2 text-xs text-[#475569] dark:text-[#CBD5E1]">
                        {item.summary}
                      </p>
                      <p className="mt-2 text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                        {getLanguageByCode(item.languageCode).name}
                        <span className="mx-1.5" aria-hidden="true">·</span>
                        {formatRelativeDate(item.createdAt)}
                      </p>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        onDeleteItem(item.id);
                        if (selectedId === item.id) {
                          const next = filtered.find((f) => f.id !== item.id);
                          setSelectedId(next?.id ?? null);
                        }
                      }}
                      aria-label={`Delete "${item.title}"`}
                      className="shrink-0 rounded-md p-1.5 text-[#94A3B8] hover:bg-white hover:text-[#B91C1C] dark:hover:bg-[#1E2D4A] dark:hover:text-[#FCA5A5] transition-colors cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>

          {/* Detail reader */}
          <div className="min-w-0">
            {selectedItem ? (
              <div className="space-y-3">
                <button
                  type="button"
                  onClick={() => setSelectedId(null)}
                  className="inline-flex lg:hidden items-center gap-1.5 text-xs font-medium text-[#475569] hover:text-[#0F172A] dark:text-[#94A3B8] dark:hover:text-white cursor-pointer"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Back to list
                </button>
                <ResourceViewer
                  key={selectedItem.id}
                  id={selectedItem.id}
                  title={selectedItem.title}
                  type={selectedItem.type}
                  subject={selectedItem.subject}
                  role={selectedItem.role}
                  summary={selectedItem.summary}
                  languageCode={selectedItem.languageCode}
                  markdown={selectedItem.markdown}
                  sources={selectedItem.sources}
                  resource={selectedItem.resource}
                  onCopy={() => handleCopy(selectedItem)}
                  copied={copiedId === selectedItem.id}
                  onDownload={() => handleDownload(selectedItem)}
                  audioStatus={getAudioStatus(selectedItem.id)}
                  onPlayAudio={(text) =>
                    onPlayAudio(text, selectedItem.id, selectedItem.languageCode)
                  }
                  onPauseAudio={onPauseAudio}
                  onStopAudio={onStopAudio}
                />
              </div>
            ) : (
              <div className="rounded-2xl border border-dashed border-[#C6D0E1] bg-white/70 p-10 text-center dark:border-[#1E2D4A] dark:bg-[#0E1628]/70">
                <p className="text-sm text-[#475569] dark:text-[#94A3B8]">
                  Select an item from the list to read it, listen aloud, or take an interactive quiz.
                </p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
