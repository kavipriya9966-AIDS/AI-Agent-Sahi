import { useEffect, useRef, useState } from 'react';
import type { ChangeEvent, FormEvent, KeyboardEvent } from 'react';
import {
  AudioLines,
  Bookmark,
  Check,
  Copy,
  ExternalLink,
  FileText,
  Globe,
  Loader2,
  Mic,
  Paperclip,
  RefreshCw,
  Send,
  Square,
  X,
} from 'lucide-react';
import { ROLES } from '../data/catalog';
import type {
  ChatMessage,
  EducationRole,
  StudyAttachment,
  TutorSession,
  UserPreferences,
} from '../types';
import { transcribeAudioBlob } from '../utils/api';
import {
  getLanguageByCode,
  getStarterPromptsForRole,
  isRtlLanguage,
} from '../utils/eduLogic';
import { blobToBase64, createSafeMediaRecorder } from '../utils/media';
import { AudioControls } from './AudioPlayerBar';
import { MarkdownContent } from './MarkdownContent';

const HERO_IMAGE_PATH = '/src/assets/images/sahi_intel_hero_1797789781897.jpg';

interface ChatWorkspaceProps {
  session: TutorSession;
  preferences: UserPreferences;
  isStreaming: boolean;
  onUpdateRole: (role: EducationRole) => void;
  onSendMessage: (
    text: string,
    options?: { attachment?: StudyAttachment; inputMode?: 'text' | 'voice'; useSearch?: boolean }
  ) => void;
  onRegenerateMessage: (assistantMsgId: string) => void;
  onStopStreaming: () => void;
  onOpenVoiceAssistant: () => void;
  onSaveExplanation: (message: ChatMessage) => void;
  savedMessageIds: Set<string>;
  getAudioStatus: (id: string) => 'idle' | 'loading' | 'playing' | 'paused';
  onPlayAudio: (text: string, id: string, languageCode: string) => void;
  onPauseAudio: () => void;
  onStopAudio: () => void;
}

export function ChatWorkspace({
  session,
  preferences,
  isStreaming,
  onUpdateRole,
  onSendMessage,
  onRegenerateMessage,
  onStopStreaming,
  onOpenVoiceAssistant,
  onSaveExplanation,
  savedMessageIds,
  getAudioStatus,
  onPlayAudio,
  onPauseAudio,
  onStopAudio,
}: ChatWorkspaceProps) {
  const [draft, setDraft] = useState('');
  const [attachment, setAttachment] = useState<StudyAttachment | null>(null);
  const [useSearch, setUseSearch] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [inputNotice, setInputNotice] = useState<string | null>(null);
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const threadEndRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const currentLanguage = getLanguageByCode(session.languageCode);
  const currentRole = ROLES.find((r) => r.id === session.role) ?? ROLES[0];
  const starterPrompts = getStarterPromptsForRole(session.role);
  const rtl = isRtlLanguage(session.languageCode);
  const isEmpty = session.messages.length === 0;

  useEffect(() => {
    if (!isEmpty) {
      threadEndRef.current?.scrollIntoView({
        behavior: isStreaming ? 'auto' : 'smooth',
        block: 'end',
      });
    }
  }, [session.messages.length, isStreaming, isEmpty]);

  const mountedRef = useRef(true);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
      if (mediaRecorderRef.current) {
        mediaRecorderRef.current.onstop = null;
        if (mediaRecorderRef.current.state !== 'inactive') {
          try {
            mediaRecorderRef.current.stop();
          } catch {
            // ignore stop errors on unmount
          }
        }
      }
      if (mediaStreamRef.current) {
        mediaStreamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);

  const handleSubmit = (e?: FormEvent) => {
    e?.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed && !attachment) return;
    if (isStreaming) return;

    const finalText =
      trimmed ||
      (attachment?.kind === 'image'
        ? 'Please explain this image step by step and solve any question shown.'
        : `Please summarize and explain this uploaded study file (${attachment?.name}) step by step.`);

    onSendMessage(finalText, {
      attachment: attachment ?? undefined,
      inputMode: 'text',
      useSearch,
    });
    setDraft('');
    setAttachment(null);
    setInputNotice(null);
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
    }
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';
    setInputNotice(null);

    try {
      if (file.type.startsWith('image/')) {
        if (file.size > 10 * 1024 * 1024) {
          setInputNotice('Please upload an image smaller than 10 MB.');
          return;
        }
        const data = await blobToBase64(file);
        const previewUrl = URL.createObjectURL(file);
        if (attachment?.previewUrl) URL.revokeObjectURL(attachment.previewUrl);
        setAttachment({
          name: file.name,
          kind: 'image',
          mimeType: file.type,
          data,
          previewUrl,
          sizeBytes: file.size,
        });
      } else if (file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')) {
        if (file.size > 12 * 1024 * 1024) {
          setInputNotice('Please upload a PDF smaller than 12 MB.');
          return;
        }
        const data = await blobToBase64(file);
        if (attachment?.previewUrl) URL.revokeObjectURL(attachment.previewUrl);
        setAttachment({
          name: file.name,
          kind: 'pdf',
          mimeType: 'application/pdf',
          data,
          sizeBytes: file.size,
        });
      } else if (
        file.type.startsWith('text/') ||
        /\.(txt|md|csv|json|py|js|jsx|ts|tsx|java|c|cpp|html|css)$/i.test(file.name)
      ) {
        if (file.size > 2 * 1024 * 1024) {
          setInputNotice('Please upload a text or code file smaller than 2 MB.');
          return;
        }
        const textContent = await file.text();
        if (attachment?.previewUrl) URL.revokeObjectURL(attachment.previewUrl);
        setAttachment({
          name: file.name,
          kind: 'text',
          mimeType: file.type || 'text/plain',
          data: 'text',
          textContent,
          sizeBytes: file.size,
        });
      } else {
        setInputNotice('Supported files: images (PNG/JPG/WebP), PDFs, and text/code notes (.txt, .md, .csv, .json, .py, .js, .ts).');
      }
    } catch {
      setInputNotice('Could not read that file. Please try uploading it again.');
    }
  };

  const stopRecordingTracks = () => {
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      mediaStreamRef.current = null;
    }
  };

  const handleToggleVoiceTyping = async () => {
    setInputNotice(null);

    if (isRecording) {
      mediaRecorderRef.current?.stop();
      setIsRecording(false);
      return;
    }

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setInputNotice('Voice typing is not supported in this browser. Try Chrome, Edge, or Safari.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;
      const { recorder, mimeType } = createSafeMediaRecorder(stream);
      audioChunksRef.current = [];

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) audioChunksRef.current.push(ev.data);
      };

      recorder.onstop = async () => {
        stopRecordingTracks();
        if (!mountedRef.current) return;
        const blob = new Blob(audioChunksRef.current, { type: mimeType });
        if (blob.size < 256) {
          setInputNotice('Recording was too short. Please try speaking again.');
          return;
        }
        setIsTranscribing(true);
        try {
          const base64 = await blobToBase64(blob);
          const transcript = await transcribeAudioBlob({
            audioBase64: base64,
            mimeType,
            languageHint: currentLanguage.name,
          });
          if (!mountedRef.current) return;
          setDraft((prev) => (prev ? `${prev} ${transcript}` : transcript));
          textareaRef.current?.focus();
        } catch (err) {
          if (mountedRef.current) {
            setInputNotice(err instanceof Error ? err.message : 'Voice typing failed. Please try again.');
          }
        } finally {
          if (mountedRef.current) setIsTranscribing(false);
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setIsRecording(true);
    } catch {
      stopRecordingTracks();
      if (mountedRef.current) {
        setInputNotice('Microphone access was blocked. Allow microphone permission to use voice typing.');
      }
    }
  };

  const handleCopyMessage = async (msg: ChatMessage) => {
    try {
      await navigator.clipboard.writeText(msg.text);
      setCopiedId(msg.id);
      if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = window.setTimeout(() => setCopiedId(null), 1800);
    } catch {
      setInputNotice('Could not copy text to clipboard.');
    }
  };

  const greetingName = preferences.displayName.trim()
    ? `Hello, ${preferences.displayName.trim()}`
    : 'Ask anything, learn clearly';

  const composer = (
    <form
      onSubmit={handleSubmit}
      className="w-full rounded-2xl border border-[#C6D0E1] bg-white p-3.5 shadow-sm transition-all focus-within:border-[#2563EB] focus-within:ring-4 focus-within:ring-[#2563EB]/10 dark:border-[#243554] dark:bg-[#0E1628] dark:focus-within:border-[#60A5FA] dark:focus-within:ring-[#60A5FA]/15"
    >
      {/* Attached file preview */}
      {attachment && (
        <div className="mb-3 flex items-center gap-3 rounded-xl border border-[#DFE4EE] bg-[#F4F6FA] p-2.5 dark:border-[#1E2D4A] dark:bg-[#131E35]">
          {attachment.kind === 'image' && attachment.previewUrl ? (
            <img
              src={attachment.previewUrl}
              alt={attachment.name}
              className="h-12 w-12 rounded-lg object-cover"
            />
          ) : (
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-[#EFF6FF] text-[#1D4ED8] dark:bg-[#16233E] dark:text-[#60A5FA]">
              <FileText className="h-5 w-5" />
            </div>
          )}
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
              {attachment.name}
            </p>
            <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8] uppercase">
              {attachment.kind === 'pdf'
                ? 'PDF document'
                : attachment.kind === 'image'
                ? 'Study image'
                : 'Study notes file'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              if (attachment?.previewUrl) URL.revokeObjectURL(attachment.previewUrl);
              setAttachment(null);
            }}
            aria-label="Remove attached file"
            className="rounded-lg p-1.5 text-[#64748B] hover:bg-[#DFE4EE] hover:text-[#0F172A] dark:text-[#94A3B8] dark:hover:bg-[#1E2D4A] dark:hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {inputNotice && (
        <p
          role="alert"
          className="mb-2.5 rounded-lg bg-[#FEF2F2] px-3 py-2 text-xs text-[#B91C1C] dark:bg-[#2A1215] dark:text-[#FCA5A5]"
        >
          {inputNotice}
        </p>
      )}

      {(isRecording || isTranscribing) && (
        <p className="mb-2 flex items-center gap-2 text-xs font-medium text-[#1D4ED8] dark:text-[#60A5FA]">
          {isTranscribing ? (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              Converting your voice into text…
            </>
          ) : (
            <>
              <Square className="h-3 w-3 fill-[#DC2626] text-[#DC2626]" />
              <span className="text-[#B91C1C] dark:text-[#FCA5A5]">
                Listening in {currentLanguage.name}… tap the mic button to stop.
              </span>
            </>
          )}
        </p>
      )}

      <label htmlFor="sahi-chat-input" className="sr-only">
        Ask anything
      </label>
      <textarea
        ref={textareaRef}
        id="sahi-chat-input"
        dir={rtl ? 'rtl' : 'ltr'}
        rows={isEmpty ? 3 : 2}
        value={draft}
        onChange={(e) => {
          setDraft(e.target.value);
          e.target.style.height = 'auto';
          e.target.style.height = `${Math.min(e.target.scrollHeight, 180)}px`;
        }}
        onKeyDown={handleKeyDown}
        placeholder="Ask anything…"
        className="w-full resize-none bg-transparent px-1 py-1 text-base text-[#0F172A] placeholder:text-[#94A3B8] dark:text-[#F1F5F9] dark:placeholder:text-[#64748B] focus:outline-none"
      />

      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-[#EDF1F7] pt-2.5 dark:border-[#1B2842]">
        {/* Left tool buttons */}
        <div className="flex flex-wrap items-center gap-1.5">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*,.pdf,text/plain,.md,.csv,.json,.py,.js,.jsx,.ts,.tsx,.java,.c,.cpp,.html,.css"
            onChange={handleFileChange}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={isStreaming}
            aria-label="Attach image, PDF, or study notes"
            title="Attach image, PDF, or notes"
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#DFE4EE] bg-white px-2.5 py-2 text-xs font-medium text-[#334155] hover:bg-[#EDF1F7] dark:border-[#1E2D4A] dark:bg-[#131E35] dark:text-[#E2E8F0] dark:hover:bg-[#1B2B4B] transition-colors cursor-pointer"
          >
            <Paperclip className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Attach</span>
          </button>

          <button
            type="button"
            onClick={() => setUseSearch((v) => !v)}
            aria-pressed={useSearch}
            title="Search the web for references and source links"
            className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border px-2.5 py-2 text-xs font-medium transition-colors cursor-pointer ${
              useSearch
                ? 'border-[#2563EB] bg-[#EFF6FF] text-[#1D4ED8] dark:border-[#60A5FA] dark:bg-[#16233E] dark:text-[#93C5FD]'
                : 'border-[#DFE4EE] bg-white text-[#334155] hover:bg-[#EDF1F7] dark:border-[#1E2D4A] dark:bg-[#131E35] dark:text-[#E2E8F0] dark:hover:bg-[#1B2B4B]'
            }`}
          >
            <Globe className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Search</span>
          </button>

          <button
            type="button"
            onClick={handleToggleVoiceTyping}
            disabled={isTranscribing || isStreaming}
            aria-label={isRecording ? 'Stop voice typing' : 'Voice typing'}
            title="Voice typing"
            className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-2 text-xs font-medium transition-colors cursor-pointer ${
              isRecording
                ? 'bg-[#DC2626] text-white hover:bg-[#B91C1C]'
                : 'border border-[#DFE4EE] bg-white text-[#334155] hover:bg-[#EDF1F7] dark:border-[#1E2D4A] dark:bg-[#131E35] dark:text-[#E2E8F0] dark:hover:bg-[#1B2B4B]'
            }`}
          >
            {isRecording ? <Square className="h-3.5 w-3.5 fill-current" /> : <Mic className="h-3.5 w-3.5" />}
            <span className="hidden sm:inline">{isRecording ? 'Stop' : 'Mic'}</span>
          </button>

          <button
            type="button"
            onClick={onOpenVoiceAssistant}
            aria-label="Open voice assistant"
            title="Talk with Voice Assistant"
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#DFE4EE] bg-white px-2.5 py-2 text-xs font-medium text-[#1D4ED8] hover:bg-[#EFF6FF] dark:border-[#1E2D4A] dark:bg-[#131E35] dark:text-[#60A5FA] dark:hover:bg-[#16233E] transition-colors cursor-pointer"
          >
            <AudioLines className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Voice</span>
          </button>
        </div>

        {/* Submit / Stop */}
        {isStreaming ? (
          <button
            type="button"
            onClick={onStopStreaming}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl bg-[#0F172A] px-4 py-2 text-xs sm:text-sm font-medium text-white hover:bg-[#1E293B] dark:bg-[#334155] dark:hover:bg-[#475569] transition-colors cursor-pointer"
          >
            <Square className="h-3.5 w-3.5 fill-current" />
            Stop
          </button>
        ) : (
          <button
            type="submit"
            disabled={(!draft.trim() && !attachment) || isTranscribing}
            aria-label="Send question"
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl bg-gradient-to-r from-[#1E3A8A] to-[#2563EB] px-4 py-2 text-xs sm:text-sm font-medium text-white shadow-xs hover:from-[#1D4ED8] hover:to-[#3B82F6] transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <Send className="h-3.5 w-3.5" />
            <span>{useSearch ? 'Search & Ask' : 'Send'}</span>
          </button>
        )}
      </div>
    </form>
  );

  /* === EMPTY / WELCOME HOMEPAGE === */
  if (isEmpty) {
    return (
      <div className="mx-auto flex w-full max-w-[920px] flex-1 flex-col justify-center px-4 py-6 sm:px-6 sm:py-8">
        {/* Midnight-sapphire welcome hero */}
        <div className="sahi-hero-panel mb-6 grid items-stretch overflow-hidden rounded-2xl border border-white/10 md:grid-cols-[minmax(0,1.35fr)_minmax(0,0.65fr)]">
          <div className="flex flex-col justify-center p-6 sm:p-7">
            <p className="text-xs font-medium text-[#93C5FD]">
              {currentRole.label}
              <span className="mx-2 text-white/30" aria-hidden="true">·</span>
              {currentLanguage.nativeName}
              <span className="mx-2 text-white/30" aria-hidden="true">·</span>
              Step-by-step learning
            </p>
            <h1 className="font-display mt-2 text-3xl sm:text-[2.25rem] font-semibold tracking-tight text-white leading-[1.14]">
              {greetingName}
            </h1>
            <p className="mt-2 max-w-[52ch] text-sm text-slate-300 leading-relaxed">
              Type, speak, search the web with sources, or upload a PDF or homework photo. Sahi adapts every answer to your level in your preferred language.
            </p>

            {/* Quick level selector */}
            <div
              role="group"
              aria-label="Choose your level"
              className="mt-4 inline-flex w-fit flex-wrap items-center gap-1 rounded-lg border border-white/15 bg-white/5 p-1"
            >
              {ROLES.map((r) => {
                const active = session.role === r.id;
                return (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => onUpdateRole(r.id)}
                    aria-pressed={active}
                    className={`rounded-md px-3 py-1 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-white text-[#0F172A]'
                        : 'text-slate-200 hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    {r.shortLabel}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="relative hidden min-h-[180px] bg-[#0B1221] md:block">
            {!heroImgFailed ? (
              <>
                <img
                  src={HERO_IMAGE_PATH}
                  alt="Optical sapphire crystal inside silver rings representing intelligent learning"
                  referrerPolicy="no-referrer"
                  onError={() => setHeroImgFailed(true)}
                  className="h-full w-full object-cover"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#0E1B36]/80 via-[#0E1B36]/15 to-transparent"
                />
              </>
            ) : (
              <div className="h-full w-full bg-gradient-to-br from-[#0F244A] to-[#091020]" />
            )}
          </div>
        </div>

        {/* Central ChatGPT-like Input Box */}
        <div className="mb-6">{composer}</div>

        {/* Friendly starter prompts */}
        <div>
          <p className="mb-2.5 text-xs font-semibold text-[#64748B] dark:text-[#94A3B8]">
            Quick ideas for {currentRole.label.toLowerCase()}s
          </p>
          <div className="grid gap-2.5 sm:grid-cols-2">
            {starterPrompts.map((item) => (
              <button
                key={item.title}
                type="button"
                onClick={() => onSendMessage(item.prompt, { inputMode: 'text' })}
                className="group rounded-xl border border-[#DFE4EE] bg-white p-3.5 text-left shadow-xs transition-all hover:-translate-y-0.5 hover:border-[#2563EB]/45 hover:shadow-md dark:border-[#1E2D4A] dark:bg-[#0E1628] dark:hover:border-[#60A5FA]/50 cursor-pointer"
              >
                <p className="text-[11px] font-medium text-[#64748B] dark:text-[#94A3B8]">
                  {item.subject}
                </p>
                <p className="mt-1 text-sm font-semibold text-[#0F172A] group-hover:text-[#1D4ED8] dark:text-[#F1F5F9] dark:group-hover:text-[#60A5FA] transition-colors">
                  {item.title}
                </p>
              </button>
            ))}
          </div>
        </div>
      </div>
    );
  }

  /* === ACTIVE CONVERSATION THREAD === */
  return (
    <div className="mx-auto flex w-full max-w-[860px] flex-1 flex-col px-4 pt-5 pb-4 sm:px-6">
      <div className="flex-1 space-y-5 pb-6" aria-live="polite">
        {session.messages.map((msg) => {
          const isUser = msg.role === 'user';
          const msgRtl = isRtlLanguage(msg.languageCode);
          const isSaved = savedMessageIds.has(msg.id);

          if (isUser) {
            return (
              <div key={msg.id} className="flex justify-end">
                <div
                  dir={msgRtl ? 'rtl' : 'ltr'}
                  className="max-w-[88%] sm:max-w-[76%] rounded-2xl bg-gradient-to-br from-[#0F2456] to-[#1D4ED8] px-5 py-3.5 text-white shadow-xs"
                >
                  {msg.attachment && (
                    <div className="mb-2.5 overflow-hidden rounded-lg border border-white/20 bg-white/10">
                      {msg.attachment.kind === 'image' && msg.attachment.previewUrl ? (
                        <img
                          src={msg.attachment.previewUrl}
                          alt={msg.attachment.name}
                          className="max-h-52 w-auto object-contain"
                        />
                      ) : (
                        <div className="flex items-center gap-2 px-3 py-2 text-xs text-blue-100">
                          <FileText className="h-4 w-4 shrink-0" />
                          <span className="truncate">{msg.attachment.name}</span>
                        </div>
                      )}
                    </div>
                  )}
                  <p className="whitespace-pre-wrap text-[0.95rem] leading-relaxed">{msg.text}</p>
                </div>
              </div>
            );
          }

          return (
            <article
              key={msg.id}
              className={`rounded-2xl border p-5 sm:p-6 shadow-xs ${
                msg.error
                  ? 'border-[#FECACA] bg-[#FEF2F2] dark:border-[#7F1D1D] dark:bg-[#2A1215]'
                  : 'border-[#DFE4EE] bg-white dark:border-[#1E2D4A] dark:bg-[#0E1628]'
              }`}
            >
              <div className="mb-3 flex items-center justify-between gap-2 text-xs text-[#64748B] dark:text-[#94A3B8]">
                <span className="inline-flex items-center gap-1.5 font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
                  <svg
                    width="13"
                    height="13"
                    viewBox="0 0 24 24"
                    fill="none"
                    aria-hidden="true"
                    className="text-[#1D4ED8] dark:text-[#60A5FA]"
                  >
                    <path d="M12 2L20 12L12 22L4 12L12 2Z" stroke="currentColor" strokeWidth="2" />
                    <circle cx="12" cy="12" r="2.75" fill="currentColor" />
                  </svg>
                  Sahi
                </span>
                <span>
                  {msg.usedSearch ? 'Web-grounded · ' : ''}
                  {getLanguageByCode(msg.languageCode).nativeName}
                </span>
              </div>

              {msg.text ? (
                <MarkdownContent content={msg.text} rtl={msgRtl} />
              ) : (
                <div className="flex items-center gap-2 text-sm text-[#475569] dark:text-[#CBD5E1]">
                  <Loader2 className="h-4 w-4 animate-spin text-[#1D4ED8] dark:text-[#60A5FA]" />
                  <span>
                    {msg.usedSearch
                      ? 'Searching reliable sources and explaining clearly…'
                      : 'Thinking step by step…'}
                  </span>
                </div>
              )}

              {/* Verified web sources */}
              {msg.sources && msg.sources.length > 0 && (
                <div className="mt-4 border-t border-[#DFE4EE] pt-3 dark:border-[#1E2D4A]">
                  <p className="mb-2 text-xs font-semibold text-[#475569] dark:text-[#94A3B8]">
                    Sources & references
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {msg.sources.map((src) => (
                      <a
                        key={src.url}
                        href={src.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex max-w-full items-center gap-1.5 rounded-lg border border-[#DFE4EE] bg-[#F4F6FA] px-2.5 py-1.5 text-xs font-medium text-[#1D4ED8] hover:bg-[#EFF6FF] dark:border-[#1E2D4A] dark:bg-[#131E35] dark:text-[#93C5FD] dark:hover:bg-[#1B2B4B] transition-colors"
                      >
                        <ExternalLink className="h-3 w-3 shrink-0" />
                        <span className="truncate max-w-[240px]">{src.title}</span>
                      </a>
                    ))}
                  </div>
                </div>
              )}

              {msg.error && (
                <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[#FECACA] pt-3 dark:border-[#7F1D1D]">
                  <button
                    type="button"
                    disabled={isStreaming}
                    onClick={() => onRegenerateMessage(msg.id)}
                    className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#FCA5A5] bg-white px-3 py-1.5 text-xs font-medium text-[#B91C1C] hover:bg-[#FEE2E2] dark:border-[#7F1D1D] dark:bg-[#1F0F12] dark:text-[#FCA5A5] dark:hover:bg-[#3A161C] cursor-pointer disabled:opacity-45"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    Try again
                  </button>
                </div>
              )}

              {/* Answer Action Bar: Play/Pause/Stop, Copy, Regenerate, Save + Follow-ups */}
              {msg.text && !msg.error && (
                <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[#DFE4EE] pt-3.5 dark:border-[#1E2D4A]">
                  <AudioControls
                    id={msg.id}
                    status={getAudioStatus(msg.id)}
                    onPlay={() => onPlayAudio(msg.text, msg.id, msg.languageCode)}
                    onPause={onPauseAudio}
                    onStop={onStopAudio}
                  />

                  <button
                    type="button"
                    onClick={() => handleCopyMessage(msg)}
                    className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#DFE4EE] bg-white px-2.5 py-1.5 text-xs font-medium text-[#334155] hover:bg-[#EDF1F7] dark:border-[#1E2D4A] dark:bg-[#131E35] dark:text-[#E2E8F0] dark:hover:bg-[#1B2B4B] cursor-pointer"
                  >
                    {copiedId === msg.id ? (
                      <Check className="h-3.5 w-3.5 text-[#047857] dark:text-[#6EE7B7]" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                    {copiedId === msg.id ? 'Copied' : 'Copy'}
                  </button>

                  <button
                    type="button"
                    disabled={isStreaming}
                    onClick={() => onRegenerateMessage(msg.id)}
                    className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#DFE4EE] bg-white px-2.5 py-1.5 text-xs font-medium text-[#334155] hover:bg-[#EDF1F7] dark:border-[#1E2D4A] dark:bg-[#131E35] dark:text-[#E2E8F0] dark:hover:bg-[#1B2B4B] cursor-pointer disabled:opacity-45"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    Regenerate
                  </button>

                  <button
                    type="button"
                    onClick={() => onSaveExplanation(msg)}
                    disabled={isSaved}
                    className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                      isSaved
                        ? 'border-[#A7F3D0] bg-[#ECFDF5] text-[#047857] dark:border-[#065F46] dark:bg-[#052E22] dark:text-[#6EE7B7]'
                        : 'border-[#DFE4EE] bg-white text-[#334155] hover:bg-[#EDF1F7] dark:border-[#1E2D4A] dark:bg-[#131E35] dark:text-[#E2E8F0] dark:hover:bg-[#1B2B4B]'
                    }`}
                  >
                    {isSaved ? <Check className="h-3.5 w-3.5" /> : <Bookmark className="h-3.5 w-3.5" />}
                    {isSaved ? 'Saved' : 'Save'}
                  </button>

                  <span className="mx-1 hidden h-4 w-px bg-[#DFE4EE] dark:bg-[#1E2D4A] sm:inline-block" aria-hidden="true" />

                  <button
                    type="button"
                    disabled={isStreaming}
                    onClick={() => onSendMessage('Explain that more simply with an everyday example.')}
                    className="whitespace-nowrap rounded-lg px-2 py-1.5 text-xs font-medium text-[#1D4ED8] hover:bg-[#EFF6FF] dark:text-[#60A5FA] dark:hover:bg-[#16233E] cursor-pointer disabled:opacity-45"
                  >
                    Simpler
                  </button>
                  <button
                    type="button"
                    disabled={isStreaming}
                    onClick={() => onSendMessage('Create 3 multiple-choice practice questions (MCQs) on this topic with explanations.')}
                    className="whitespace-nowrap rounded-lg px-2 py-1.5 text-xs font-medium text-[#1D4ED8] hover:bg-[#EFF6FF] dark:text-[#60A5FA] dark:hover:bg-[#16233E] cursor-pointer disabled:opacity-45"
                  >
                    Quiz me
                  </button>
                  <button
                    type="button"
                    disabled={isStreaming}
                    onClick={() => onSendMessage('Summarize the key points above into concise study notes.')}
                    className="whitespace-nowrap rounded-lg px-2 py-1.5 text-xs font-medium text-[#1D4ED8] hover:bg-[#EFF6FF] dark:text-[#60A5FA] dark:hover:bg-[#16233E] cursor-pointer disabled:opacity-45"
                  >
                    Notes
                  </button>
                </div>
              )}
            </article>
          );
        })}
        <div ref={threadEndRef} className="h-4 scroll-mb-44" />
      </div>

      {/* Bottom Sticky Composer */}
      <div className="sticky bottom-0 bg-gradient-to-t from-[#F4F6FA] via-[#F4F6FA]/95 to-transparent pt-3 pb-1 dark:from-[#070B14] dark:via-[#070B14]/95">
        {composer}
      </div>
    </div>
  );
}
