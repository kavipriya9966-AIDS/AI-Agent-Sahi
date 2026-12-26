import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import {
  Bookmark,
  Check,
  Copy,
  ExternalLink,
  Loader2,
  MessageSquare,
  Mic,
  Search,
  Square,
} from 'lucide-react';
import type { SearchEntry, UserPreferences } from '../types';
import { runSmartSearch, transcribeAudioBlob } from '../utils/api';
import { getLanguageByCode, isRtlLanguage } from '../utils/eduLogic';
import { blobToBase64, createSafeMediaRecorder } from '../utils/media';
import { AudioControls } from './AudioPlayerBar';
import { MarkdownContent } from './MarkdownContent';

interface SmartSearchViewProps {
  preferences: UserPreferences;
  entries: SearchEntry[];
  pendingQuery?: string;
  onConsumePendingQuery?: () => void;
  onAddEntry: (entry: SearchEntry) => void;
  onSaveEntry: (entry: SearchEntry) => void;
  onContinueInChat: (entry: SearchEntry) => void;
  savedIds: Set<string>;
  getAudioStatus: (id: string) => 'idle' | 'loading' | 'playing' | 'paused';
  onPlayAudio: (text: string, id: string, languageCode: string) => void;
  onPauseAudio: () => void;
  onStopAudio: () => void;
}

const SUGGESTED_SEARCHES = [
  'How does CRISPR gene editing work in medicine?',
  'Recent developments in renewable solar battery storage',
  'Difference between supervised and unsupervised machine learning',
  'Causes and lasting effects of the Renaissance',
];

export function SmartSearchView({
  preferences,
  entries,
  pendingQuery,
  onConsumePendingQuery,
  onAddEntry,
  onSaveEntry,
  onContinueInChat,
  savedIds,
  getAudioStatus,
  onPlayAudio,
  onPauseAudio,
  onStopAudio,
}: SmartSearchViewProps) {
  const [query, setQuery] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const mountedRef = useRef(true);
  const copyTimerRef = useRef<number | null>(null);

  const langObj = getLanguageByCode(preferences.languageCode);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
      if (recorderRef.current) {
        recorderRef.current.onstop = null;
        if (recorderRef.current.state !== 'inactive') {
          try {
            recorderRef.current.stop();
          } catch {
            // ignore stop errors on unmount
          }
        }
      }
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (pendingQuery && pendingQuery.trim()) {
      const q = pendingQuery.trim();
      setQuery(q);
      onConsumePendingQuery?.();
      void executeSearch(q);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingQuery]);

  const executeSearch = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed) {
      setError('Please enter a question or topic to search.');
      return;
    }
    setError(null);
    setIsLoading(true);
    try {
      const result = await runSmartSearch({
        query: trimmed,
        role: preferences.role,
        subject: preferences.subject,
        languageName: langObj.name,
        depth: preferences.depth,
      });
      onAddEntry({
        id: `srch-${Date.now()}`,
        query: trimmed,
        answer: result.answer,
        sources: result.sources,
        grounded: result.grounded,
        note: result.note,
        languageCode: preferences.languageCode,
        subject: preferences.subject,
        timestamp: new Date().toISOString(),
      });
      setQuery('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Search could not be completed.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    executeSearch(query);
  };

  const stopTracks = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  };

  const handleVoiceSearch = async () => {
    setError(null);
    if (isRecording) {
      recorderRef.current?.stop();
      setIsRecording(false);
      return;
    }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setError('Voice input is not supported in this browser.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const { recorder, mimeType } = createSafeMediaRecorder(stream);
      chunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      recorder.onstop = async () => {
        stopTracks();
        if (!mountedRef.current) return;
        const blob = new Blob(chunksRef.current, { type: mimeType });
        if (blob.size < 256) {
          setError('Recording was too short. Please try speaking again.');
          return;
        }
        setIsTranscribing(true);
        try {
          const base64 = await blobToBase64(blob);
          const transcript = await transcribeAudioBlob({
            audioBase64: base64,
            mimeType,
            languageHint: langObj.name,
          });
          if (!mountedRef.current) return;
          setQuery(transcript);
          void executeSearch(transcript);
        } catch (err) {
          if (mountedRef.current) {
            setError(err instanceof Error ? err.message : 'Could not recognize speech.');
          }
        } finally {
          if (mountedRef.current) setIsTranscribing(false);
        }
      };
      recorderRef.current = recorder;
      recorder.start();
      setIsRecording(true);
    } catch {
      stopTracks();
      if (mountedRef.current) setError('Microphone permission was denied.');
    }
  };

  const handleCopy = async (entry: SearchEntry) => {
    try {
      await navigator.clipboard.writeText(entry.answer);
      setCopiedId(entry.id);
      if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = window.setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div className="mx-auto w-full max-w-[960px] px-4 py-6 sm:px-8 sm:py-8 space-y-8">
      {/* Smart Search Hero Panel */}
      <section className="sahi-hero-panel rounded-2xl border border-white/10 p-6 sm:p-8 text-white">
        <p className="text-xs font-medium text-[#93C5FD]">
          Smart Academic Search
          <span className="mx-2 text-white/30" aria-hidden="true">·</span>
          Answers with verified source links
        </p>
        <h1 className="font-display mt-2 text-3xl sm:text-4xl font-semibold tracking-tight">
          Search any topic in plain language
        </h1>
        <p className="mt-2 max-w-[60ch] text-sm text-slate-300 leading-relaxed">
          Ask natural questions in {langObj.name} by typing or speaking. Sahi searches the web and writes a clear explanation with clickable references.
        </p>

        <form onSubmit={handleSubmit} className="mt-6 flex flex-col gap-2.5 sm:flex-row">
          <div className="relative flex-1">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
            />
            <label htmlFor="smart-search-input" className="sr-only">
              Search academic questions
            </label>
            <input
              id="smart-search-input"
              type="search"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                if (error) setError(null);
              }}
              placeholder="Ask a question to search and learn…"
              className="w-full rounded-xl border border-white/15 bg-[#0F1B33] py-3 pl-10 pr-12 text-sm sm:text-base text-white placeholder:text-slate-400 focus:border-[#60A5FA]"
            />
            <button
              type="button"
              onClick={handleVoiceSearch}
              disabled={isLoading || isTranscribing}
              aria-label={isRecording ? 'Stop voice search' : 'Search by voice'}
              className={`absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-2 transition-colors cursor-pointer ${
                isRecording
                  ? 'bg-[#DC2626] text-white'
                  : 'text-slate-300 hover:bg-white/10 hover:text-white'
              }`}
            >
              {isTranscribing ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : isRecording ? (
                <Square className="h-4 w-4 fill-current" />
              ) : (
                <Mic className="h-4 w-4" />
              )}
            </button>
          </div>
          <button
            type="submit"
            disabled={isLoading || isTranscribing}
            className="inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-gradient-to-r from-[#2563EB] to-[#0EA5E9] px-6 py-3 text-sm font-medium text-white hover:from-[#1D4ED8] hover:to-[#0284C7] transition-all cursor-pointer disabled:opacity-60"
          >
            {isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
            {isLoading ? 'Searching…' : 'Search'}
          </button>
        </form>

        {error && (
          <p role="alert" className="mt-3 rounded-lg border border-[#7F1D1D] bg-[#2A1215] px-3.5 py-2 text-xs text-[#FCA5A5]">
            {error}
          </p>
        )}

        <div className="mt-4 flex flex-wrap gap-2">
          {SUGGESTED_SEARCHES.map((s) => (
            <button
              key={s}
              type="button"
              disabled={isLoading || isTranscribing}
              onClick={() => executeSearch(s)}
              className="rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-xs text-slate-200 hover:bg-white/15 hover:text-white transition-colors cursor-pointer disabled:opacity-50"
            >
              {s}
            </button>
          ))}
        </div>
      </section>

      {/* Search Results */}
      <section className="space-y-5">
        {isLoading && (
          <div
            role="status"
            aria-live="polite"
            className="flex items-center gap-3 rounded-2xl border border-[#BFDBFE] bg-[#EFF6FF]/70 px-6 py-5 text-sm font-medium text-[#1E3A8A] dark:border-[#1E3A8A] dark:bg-[#101C36] dark:text-[#93C5FD]"
          >
            <Loader2 className="h-4 w-4 animate-spin shrink-0" />
            <span>Searching and preparing a clear explanation in {langObj.name}…</span>
          </div>
        )}

        {entries.length === 0 && !isLoading ? (
          <div className="rounded-2xl border border-dashed border-[#C6D0E1] bg-white/70 p-10 text-center dark:border-[#1E2D4A] dark:bg-[#0E1628]/70">
            <p className="text-sm text-[#475569] dark:text-[#94A3B8]">
              Enter a question above or pick one of the suggestions to get a clear answer with source links.
            </p>
          </div>
        ) : (
          [...entries].reverse().map((entry) => {
            const rtl = isRtlLanguage(entry.languageCode);
            const saved = savedIds.has(entry.id);
            return (
              <article
                key={entry.id}
                className="rounded-2xl border border-[#DFE4EE] bg-white p-6 shadow-xs dark:border-[#1E2D4A] dark:bg-[#0E1628]"
              >
                <p className="text-xs font-medium text-[#64748B] dark:text-[#94A3B8]">
                  Smart Search · {getLanguageByCode(entry.languageCode).nativeName}
                </p>
                <h2
                  dir={rtl ? 'rtl' : 'ltr'}
                  className="font-display mt-1 text-xl sm:text-2xl font-semibold text-[#0F172A] dark:text-[#F8FAFC]"
                >
                  {entry.query}
                </h2>

                <div className="mt-4">
                  <MarkdownContent content={entry.answer} rtl={rtl} />
                </div>

                {entry.sources.length > 0 && (
                  <div className="mt-5 border-t border-[#DFE4EE] pt-4 dark:border-[#1E2D4A]">
                    <p className="mb-2 text-xs font-semibold text-[#475569] dark:text-[#94A3B8]">
                      References & source links
                    </p>
                    <div className="grid gap-2 sm:grid-cols-2">
                      {entry.sources.map((src) => (
                        <a
                          key={src.url}
                          href={src.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-center gap-2 rounded-lg border border-[#DFE4EE] bg-[#F4F6FA] px-3 py-2 text-xs font-medium text-[#1D4ED8] hover:bg-[#EFF6FF] dark:border-[#1E2D4A] dark:bg-[#131E35] dark:text-[#93C5FD] dark:hover:bg-[#1B2B4B] transition-colors"
                        >
                          <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                          <span className="truncate">{src.title}</span>
                        </a>
                      ))}
                    </div>
                  </div>
                )}

                <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-[#DFE4EE] pt-3.5 dark:border-[#1E2D4A]">
                  <AudioControls
                    id={entry.id}
                    status={getAudioStatus(entry.id)}
                    onPlay={() => onPlayAudio(entry.answer, entry.id, entry.languageCode)}
                    onPause={onPauseAudio}
                    onStop={onStopAudio}
                  />
                  <button
                    type="button"
                    onClick={() => handleCopy(entry)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#DFE4EE] bg-white px-2.5 py-1.5 text-xs font-medium text-[#334155] hover:bg-[#EDF1F7] dark:border-[#1E2D4A] dark:bg-[#131E35] dark:text-[#E2E8F0] dark:hover:bg-[#1B2B4B] cursor-pointer"
                  >
                    {copiedId === entry.id ? <Check className="h-3.5 w-3.5 text-[#047857]" /> : <Copy className="h-3.5 w-3.5" />}
                    {copiedId === entry.id ? 'Copied' : 'Copy'}
                  </button>
                  <button
                    type="button"
                    onClick={() => onContinueInChat(entry)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#DFE4EE] bg-white px-2.5 py-1.5 text-xs font-medium text-[#1D4ED8] hover:bg-[#EFF6FF] dark:border-[#1E2D4A] dark:bg-[#131E35] dark:text-[#60A5FA] dark:hover:bg-[#16233E] cursor-pointer"
                  >
                    <MessageSquare className="h-3.5 w-3.5" />
                    Continue in Chat
                  </button>
                  <button
                    type="button"
                    onClick={() => onSaveEntry(entry)}
                    disabled={saved}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium cursor-pointer ${
                      saved
                        ? 'border-[#A7F3D0] bg-[#ECFDF5] text-[#047857] dark:border-[#065F46] dark:bg-[#052E22] dark:text-[#6EE7B7]'
                        : 'border-[#DFE4EE] bg-white text-[#334155] hover:bg-[#EDF1F7] dark:border-[#1E2D4A] dark:bg-[#131E35] dark:text-[#E2E8F0] dark:hover:bg-[#1B2B4B]'
                    }`}
                  >
                    {saved ? <Check className="h-3.5 w-3.5" /> : <Bookmark className="h-3.5 w-3.5" />}
                    {saved ? 'Saved' : 'Save'}
                  </button>
                </div>
              </article>
            );
          })
        )}
      </section>
    </div>
  );
}
