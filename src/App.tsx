import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AudioLines, Mic, Moon, PanelLeft, Sun, X } from 'lucide-react';
import { ChatWorkspace } from './components/ChatWorkspace';
import { LibraryView } from './components/LibraryView';
import { SettingsModal } from './components/SettingsModal';
import { Sidebar } from './components/Sidebar';
import { SmartSearchView } from './components/SmartSearchView';
import { StudioView } from './components/StudioView';
import { VoiceCommandModal } from './components/VoiceCommandModal';
import { VoiceLabView } from './components/VoiceLabView';
import { LANGUAGES } from './data/catalog';
import { SEED_LIBRARY_ITEMS } from './data/seedLibrary';
import type {
  AppView,
  ChatMessage,
  EducationRole,
  LibraryItem,
  SearchEntry,
  StudioResourceType,
  StudyAttachment,
  TutorSession,
  UserPreferences,
  VoiceTurn,
} from './types';
import { streamTutorAnswer, synthesizeSpeech } from './utils/api';
import { buildSessionTitle, getLanguageByCode } from './utils/eduLogic';
import type { VoiceCommandAction } from './utils/voiceCommands';

function createEmptySession(params: {
  role: EducationRole;
  subject: string;
  languageCode: string;
  depth: TutorSession['depth'];
  stepByStep?: boolean;
}): TutorSession {
  return {
    id: `sess-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    title: 'New Chat',
    role: params.role,
    subject: params.subject,
    languageCode: params.languageCode,
    depth: params.depth,
    stepByStep: params.stepByStep ?? true,
    messages: [],
    updatedAt: new Date().toISOString(),
  };
}

const STORAGE_KEYS = {
  preferences: 'sahi_preferences_v1',
  sessions: 'sahi_tutor_sessions_v1',
  library: 'sahi_library_items_v1',
  searches: 'sahi_search_entries_v1',
  voiceTurns: 'sahi_voice_turns_v1',
} as const;

const DEFAULT_PREFERENCES: UserPreferences = {
  displayName: '',
  role: 'college',
  subject: 'General Academics',
  languageCode: 'en',
  depth: 'standard',
  stepByStep: true,
  voice: 'Kore',
  theme: 'light',
};

function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

const VIEW_TITLES: Record<AppView, string> = {
  tutor: 'Chat',
  search: 'Smart Search',
  voice: 'Voice Assistant',
  studio: 'Teaching Studio',
  library: 'Saved Library',
};

export default function App() {
  const [preferences, setPreferences] = useState<UserPreferences>(() => ({
    ...DEFAULT_PREFERENCES,
    ...readStorage<Partial<UserPreferences>>(STORAGE_KEYS.preferences, {}),
  }));

  const [sessions, setSessions] = useState<TutorSession[]>(() => {
    const stored = readStorage<TutorSession[]>(STORAGE_KEYS.sessions, []);
    if (stored.length > 0) return stored;
    return [
      createEmptySession({
        role: DEFAULT_PREFERENCES.role,
        subject: DEFAULT_PREFERENCES.subject,
        languageCode: DEFAULT_PREFERENCES.languageCode,
        depth: DEFAULT_PREFERENCES.depth,
      }),
    ];
  });

  const [activeSessionId, setActiveSessionId] = useState<string>(() => sessions[0]?.id ?? '');
  const [libraryItems, setLibraryItems] = useState<LibraryItem[]>(() => {
    const stored = readStorage<LibraryItem[] | null>(STORAGE_KEYS.library, null);
    return stored && Array.isArray(stored) ? stored : SEED_LIBRARY_ITEMS;
  });
  const [searchEntries, setSearchEntries] = useState<SearchEntry[]>(() =>
    readStorage<SearchEntry[]>(STORAGE_KEYS.searches, [])
  );
  const [voiceTurns, setVoiceTurns] = useState<VoiceTurn[]>(() =>
    readStorage<VoiceTurn[]>(STORAGE_KEYS.voiceTurns, [])
  );

  const [activeView, setActiveView] = useState<AppView>('tutor');
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [voiceCmdOpen, setVoiceCmdOpen] = useState(false);

  const [pendingSearchQuery, setPendingSearchQuery] = useState<string | undefined>(undefined);
  const [pendingStudioType, setPendingStudioType] = useState<StudioResourceType | undefined>(
    undefined
  );

  const [isStreaming, setIsStreaming] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [audioState, setAudioState] = useState<{
    id: string | null;
    status: 'idle' | 'loading' | 'playing' | 'paused';
  }>({ id: null, status: 'idle' });

  const abortRef = useRef<AbortController | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioCacheRef = useRef<Map<string, string>>(new Map());
  const attachmentCacheRef = useRef<Map<string, StudyAttachment>>(new Map());
  const noticeTimerRef = useRef<number | null>(null);

  const showNotice = useCallback((text: string) => {
    setNotice(text);
    if (noticeTimerRef.current) window.clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = window.setTimeout(() => setNotice(null), 3200);
  }, []);

  // Sync Tailwind dark class on <html>
  useEffect(() => {
    document.documentElement.classList.toggle('dark', preferences.theme === 'dark');
  }, [preferences.theme]);

  // Persist user preferences, sessions, library, and searches
  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.preferences, JSON.stringify(preferences));
    } catch {
      // ignore quota errors
    }
  }, [preferences]);

  // Persist sessions with a short debounce so streaming tokens never block the UI thread
  useEffect(() => {
    const delay = isStreaming ? 600 : 120;
    const timer = window.setTimeout(() => {
      try {
        const serializable = sessions.map((sess) => ({
          ...sess,
          messages: sess.messages.map((m) =>
            m.attachment?.previewUrl
              ? { ...m, attachment: { ...m.attachment, previewUrl: undefined } }
              : m
          ),
        }));
        window.localStorage.setItem(STORAGE_KEYS.sessions, JSON.stringify(serializable));
      } catch {
        // ignore quota errors
      }
    }, delay);
    return () => window.clearTimeout(timer);
  }, [sessions, isStreaming]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.library, JSON.stringify(libraryItems));
    } catch {
      // ignore quota errors
    }
  }, [libraryItems]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.searches, JSON.stringify(searchEntries.slice(-25)));
    } catch {
      // ignore quota errors
    }
  }, [searchEntries]);

  useEffect(() => {
    try {
      const serializable = voiceTurns.slice(-20).map(({ audioUrl: _audioUrl, ...rest }) => rest);
      window.localStorage.setItem(STORAGE_KEYS.voiceTurns, JSON.stringify(serializable));
    } catch {
      // ignore quota errors
    }
  }, [voiceTurns]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      audioRef.current?.pause();
      if (noticeTimerRef.current) window.clearTimeout(noticeTimerRef.current);
    };
  }, []);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [activeView]);

  const activeSession = useMemo(() => {
    return (
      sessions.find((s) => s.id === activeSessionId) ??
      sessions[0] ??
      createEmptySession({
        role: preferences.role,
        subject: preferences.subject,
        languageCode: preferences.languageCode,
        depth: preferences.depth,
      })
    );
  }, [sessions, activeSessionId, preferences]);

  const savedIds = useMemo(() => new Set(libraryItems.map((i) => i.id)), [libraryItems]);

  const updatePreferences = useCallback((patch: Partial<UserPreferences>) => {
    setPreferences((prev) => ({ ...prev, ...patch }));
    // Keep active session aligned with role/language/depth/stepByStep changes when changed globally
    setSessions((prev) =>
      prev.map((sess) => {
        if (sess.id !== activeSessionId) return sess;
        return {
          ...sess,
          ...(patch.role ? { role: patch.role } : {}),
          ...(patch.subject ? { subject: patch.subject } : {}),
          ...(patch.languageCode ? { languageCode: patch.languageCode } : {}),
          ...(patch.depth ? { depth: patch.depth } : {}),
          ...(typeof patch.stepByStep === 'boolean' ? { stepByStep: patch.stepByStep } : {}),
        };
      })
    );
  }, [activeSessionId]);

  const detachCurrentAudio = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.onended = null;
      audioRef.current.onerror = null;
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
  }, []);

  const handleStopAudio = useCallback(() => {
    detachCurrentAudio();
    setAudioState({ id: null, status: 'idle' });
  }, [detachCurrentAudio]);

  const handlePauseAudio = useCallback(() => {
    if (audioRef.current && audioState.status === 'playing') {
      audioRef.current.pause();
      setAudioState((prev) => ({ ...prev, status: 'paused' }));
    }
  }, [audioState.status]);

  const handlePlayAudio = useCallback(
    async (text: string, id: string, languageCode: string) => {
      const cacheKey = `${id}|${preferences.voice}|${languageCode}`;

      // Resume if the same item is currently paused
      if (audioState.id === id && audioState.status === 'paused' && audioRef.current) {
        try {
          await audioRef.current.play();
          setAudioState({ id, status: 'playing' });
        } catch {
          showNotice('Could not resume audio playback.');
        }
        return;
      }

      detachCurrentAudio();

      const cachedUrl = audioCacheRef.current.get(cacheKey);
      if (cachedUrl) {
        const player = new Audio(cachedUrl);
        audioRef.current = player;
        player.onended = () => setAudioState({ id: null, status: 'idle' });
        player.onerror = () => setAudioState({ id: null, status: 'idle' });
        setAudioState({ id, status: 'playing' });
        try {
          await player.play();
        } catch {
          setAudioState({ id: null, status: 'idle' });
        }
        return;
      }

      setAudioState({ id, status: 'loading' });
      try {
        const lang = getLanguageByCode(languageCode);
        const { audioUrl } = await synthesizeSpeech({
          text,
          languageCode: lang.speechLocale,
          voice: preferences.voice,
        });
        audioCacheRef.current.set(cacheKey, audioUrl);
        const player = new Audio(audioUrl);
        audioRef.current = player;
        player.onended = () => setAudioState({ id: null, status: 'idle' });
        player.onerror = () => setAudioState({ id: null, status: 'idle' });
        setAudioState({ id, status: 'playing' });
        await player.play();
      } catch (err) {
        setAudioState({ id: null, status: 'idle' });
        showNotice(err instanceof Error ? err.message : 'Audio playback failed.');
      }
    },
    [audioState, detachCurrentAudio, preferences.voice, showNotice]
  );

  const getAudioStatus = useCallback(
    (id: string): 'idle' | 'loading' | 'playing' | 'paused' => {
      return audioState.id === id ? audioState.status : 'idle';
    },
    [audioState]
  );

  const handleNewChat = useCallback(() => {
    abortRef.current?.abort();
    setIsStreaming(false);
    const fresh = createEmptySession({
      role: preferences.role,
      subject: preferences.subject,
      languageCode: preferences.languageCode,
      depth: preferences.depth,
    });
    fresh.stepByStep = preferences.stepByStep;
    setSessions((prev) => [fresh, ...prev]);
    setActiveSessionId(fresh.id);
    setActiveView('tutor');
  }, [preferences]);

  const handleDeleteSession = useCallback(
    (sessionId: string) => {
      if (sessionId === activeSessionId) {
        abortRef.current?.abort();
        setIsStreaming(false);
      }

      const remaining = sessions.filter((s) => s.id !== sessionId);
      if (remaining.length === 0) {
        const fallback = createEmptySession({
          role: preferences.role,
          subject: preferences.subject,
          languageCode: preferences.languageCode,
          depth: preferences.depth,
          stepByStep: preferences.stepByStep,
        });
        setSessions([fallback]);
        setActiveSessionId(fallback.id);
        return;
      }

      setSessions(remaining);
      if (activeSessionId === sessionId) {
        setActiveSessionId(remaining[0].id);
      }
    },
    [activeSessionId, preferences, sessions]
  );

  const runTutorStream = useCallback(
    async (
      sessionSnapshot: TutorSession,
      historyBeforeTurn: Array<{ role: 'user' | 'assistant'; text: string }>,
      questionText: string,
      assistantMsgId: string,
      options?: { attachment?: StudyAttachment; useSearch?: boolean }
    ) => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      setIsStreaming(true);

      const lang = getLanguageByCode(sessionSnapshot.languageCode);

      let pendingDelta = '';
      let rafId: number | null = null;

      const flushDelta = () => {
        if (rafId !== null) {
          window.cancelAnimationFrame(rafId);
          rafId = null;
        }
        if (!pendingDelta) return;
        const chunkToApply = pendingDelta;
        pendingDelta = '';
        setSessions((prev) =>
          prev.map((sess) => {
            if (sess.id !== sessionSnapshot.id) return sess;
            return {
              ...sess,
              updatedAt: new Date().toISOString(),
              messages: sess.messages.map((m) =>
                m.id === assistantMsgId ? { ...m, text: m.text + chunkToApply } : m
              ),
            };
          })
        );
      };

      try {
        await streamTutorAnswer(
          {
            question: questionText,
            history: historyBeforeTurn,
            role: sessionSnapshot.role,
            subject: sessionSnapshot.subject,
            languageName: lang.name,
            depth: sessionSnapshot.depth,
            stepByStep: sessionSnapshot.stepByStep,
            userName: preferences.displayName.trim() || undefined,
            useSearch: options?.useSearch,
            attachment: options?.attachment
              ? {
                  name: options.attachment.name,
                  mimeType: options.attachment.mimeType,
                  data: options.attachment.data,
                  textContent: options.attachment.textContent,
                }
              : undefined,
          },
          {
            onDelta: (chunk: string) => {
              pendingDelta += chunk;
              if (rafId === null) {
                rafId = window.requestAnimationFrame(flushDelta);
              }
            },
            onSources: (sources: NonNullable<ChatMessage['sources']>) => {
              flushDelta();
              setSessions((prev) =>
                prev.map((sess) => {
                  if (sess.id !== sessionSnapshot.id) return sess;
                  return {
                    ...sess,
                    messages: sess.messages.map((m) =>
                      m.id === assistantMsgId ? { ...m, sources } : m
                    ),
                  };
                })
              );
            },
            onDone: () => {
              flushDelta();
              setIsStreaming(false);
            },
            onError: (msg: string) => {
              flushDelta();
              setSessions((prev) =>
                prev.map((sess) => {
                  if (sess.id !== sessionSnapshot.id) return sess;
                  return {
                    ...sess,
                    messages: sess.messages.map((m) =>
                      m.id === assistantMsgId ? { ...m, text: msg, error: true } : m
                    ),
                  };
                })
              );
              setIsStreaming(false);
            },
          },
          controller.signal
        );
      } catch (err) {
        flushDelta();
        if ((err as Error).name === 'AbortError') {
          setIsStreaming(false);
          return;
        }
        const message =
          err instanceof Error ? err.message : 'Something went wrong reaching Sahi.';
        setSessions((prev) =>
          prev.map((sess) => {
            if (sess.id !== sessionSnapshot.id) return sess;
            return {
              ...sess,
              messages: sess.messages.map((m) =>
                m.id === assistantMsgId ? { ...m, text: message, error: true } : m
              ),
            };
          })
        );
        setIsStreaming(false);
      }
    },
    [preferences.displayName]
  );

  const handleSendMessage = useCallback(
    (
      text: string,
      options?: {
        attachment?: StudyAttachment;
        inputMode?: 'text' | 'voice';
        useSearch?: boolean;
      }
    ) => {
      const trimmed = text.trim();
      if (!trimmed) return;

      const userMsgId = `msg-u-${Date.now()}`;
      if (options?.attachment) {
        attachmentCacheRef.current.set(userMsgId, options.attachment);
      }

      const userMsg: ChatMessage = {
        id: userMsgId,
        role: 'user',
        text: trimmed,
        timestamp: new Date().toISOString(),
        languageCode: activeSession.languageCode,
        attachment: options?.attachment
          ? {
              name: options.attachment.name,
              kind: options.attachment.kind,
              previewUrl: options.attachment.previewUrl,
            }
          : undefined,
        inputMode: options?.inputMode ?? 'text',
      };

      const assistantMsgId = `msg-a-${Date.now() + 1}`;
      const assistantPlaceholder: ChatMessage = {
        id: assistantMsgId,
        role: 'assistant',
        text: '',
        timestamp: new Date().toISOString(),
        languageCode: activeSession.languageCode,
        usedSearch: Boolean(options?.useSearch),
      };

      const historyBeforeTurn = activeSession.messages
        .filter((m) => !m.error && m.text.trim())
        .map((m) => ({ role: m.role, text: m.text }));

      const updatedSession: TutorSession = {
        ...activeSession,
        title:
          activeSession.messages.length === 0 ? buildSessionTitle(trimmed) : activeSession.title,
        updatedAt: new Date().toISOString(),
        messages: [...activeSession.messages, userMsg, assistantPlaceholder],
      };

      setSessions((prev) => {
        const exists = prev.some((s) => s.id === updatedSession.id);
        return exists
          ? prev.map((s) => (s.id === updatedSession.id ? updatedSession : s))
          : [updatedSession, ...prev];
      });
      setActiveSessionId(updatedSession.id);
      setActiveView('tutor');

      void runTutorStream(updatedSession, historyBeforeTurn, trimmed, assistantMsgId, options);
    },
    [activeSession, runTutorStream]
  );

  const handleRegenerateMessage = useCallback(
    (assistantMsgId: string) => {
      if (isStreaming) return;
      const idx = activeSession.messages.findIndex((m) => m.id === assistantMsgId);
      if (idx <= 0) return;

      const userMsg = [...activeSession.messages.slice(0, idx)]
        .reverse()
        .find((m) => m.role === 'user');
      if (!userMsg) return;

      const historyBefore = activeSession.messages
        .slice(0, idx - 1)
        .filter((m) => !m.error && m.text.trim())
        .map((m) => ({ role: m.role, text: m.text }));

      for (const key of Array.from(audioCacheRef.current.keys())) {
        if (key.startsWith(`${assistantMsgId}|`)) {
          audioCacheRef.current.delete(key);
        }
      }
      if (audioState.id === assistantMsgId) {
        handleStopAudio();
      }
      setSessions((prev) =>
        prev.map((sess) => {
          if (sess.id !== activeSession.id) return sess;
          return {
            ...sess,
            updatedAt: new Date().toISOString(),
            messages: sess.messages.map((m) =>
              m.id === assistantMsgId ? { ...m, text: '', error: false, sources: undefined } : m
            ),
          };
        })
      );

      void runTutorStream(activeSession, historyBefore, userMsg.text, assistantMsgId, {
        useSearch: activeSession.messages[idx]?.usedSearch,
        attachment: attachmentCacheRef.current.get(userMsg.id),
      });
    },
    [activeSession, audioState.id, handleStopAudio, isStreaming, runTutorStream]
  );

  const handleStopStreaming = useCallback(() => {
    abortRef.current?.abort();
    setIsStreaming(false);
  }, []);

  const handleSaveExplanation = useCallback(
    (message: ChatMessage) => {
      if (savedIds.has(message.id)) return;
      const titleLine =
        message.text
          .split('\n')
          .find((l) => l.trim().length > 0)
          ?.replace(/^[#*\-\s]+/, '')
          .slice(0, 72) || activeSession.title;
      const item: LibraryItem = {
        id: message.id,
        type: 'explanation',
        title: titleLine,
        summary: `${activeSession.subject} · Saved from Chat`,
        subject: activeSession.subject,
        role: activeSession.role,
        languageCode: message.languageCode,
        createdAt: new Date().toISOString(),
        markdown: message.text,
        sources: message.sources,
      };
      setLibraryItems((prev) => [item, ...prev]);
      showNotice('Saved to your Library.');
    },
    [activeSession, savedIds, showNotice]
  );

  const handleSaveSearchEntry = useCallback(
    (entry: SearchEntry) => {
      if (savedIds.has(entry.id)) return;
      const item: LibraryItem = {
        id: entry.id,
        type: 'explanation',
        title: entry.query.slice(0, 76),
        summary: `Smart Search answer with ${entry.sources.length} source${
          entry.sources.length === 1 ? '' : 's'
        }`,
        subject: entry.subject,
        role: preferences.role,
        languageCode: entry.languageCode,
        createdAt: new Date().toISOString(),
        markdown: entry.answer,
        sources: entry.sources,
      };
      setLibraryItems((prev) => [item, ...prev]);
      showNotice('Search answer saved to your Library.');
    },
    [preferences.role, savedIds, showNotice]
  );

  const handleContinueSearchInChat = useCallback(
    (entry: SearchEntry) => {
      const fresh = createEmptySession({
        role: preferences.role,
        subject: entry.subject,
        languageCode: entry.languageCode,
        depth: preferences.depth,
      });
      fresh.title = buildSessionTitle(entry.query);
      fresh.messages = [
        {
          id: `msg-u-${Date.now()}`,
          role: 'user',
          text: entry.query,
          timestamp: entry.timestamp,
          languageCode: entry.languageCode,
        },
        {
          id: `msg-a-${Date.now() + 1}`,
          role: 'assistant',
          text: entry.answer,
          timestamp: entry.timestamp,
          languageCode: entry.languageCode,
          sources: entry.sources,
          usedSearch: true,
        },
      ];
      setSessions((prev) => [fresh, ...prev]);
      setActiveSessionId(fresh.id);
      setActiveView('tutor');
    },
    [preferences.depth, preferences.role]
  );

  const handleSaveVoiceTurn = useCallback(
    (turn: VoiceTurn) => {
      if (savedIds.has(turn.id)) return;
      const item: LibraryItem = {
        id: turn.id,
        type: 'explanation',
        title: turn.transcript.slice(0, 76),
        summary: 'Saved from Voice Assistant',
        subject: preferences.subject,
        role: preferences.role,
        languageCode: turn.responseLanguageCode,
        createdAt: new Date().toISOString(),
        markdown: turn.answer,
      };
      setLibraryItems((prev) => [item, ...prev]);
      showNotice('Voice answer saved to your Library.');
    },
    [preferences.role, preferences.subject, savedIds, showNotice]
  );

  const handleContinueVoiceInChat = useCallback(
    (turn: VoiceTurn) => {
      handleStopAudio();
      const fresh = createEmptySession({
        role: preferences.role,
        subject: preferences.subject,
        languageCode: turn.responseLanguageCode,
        depth: preferences.depth,
        stepByStep: preferences.stepByStep,
      });
      fresh.title = buildSessionTitle(turn.transcript);
      fresh.messages = [
        {
          id: `msg-u-${Date.now()}`,
          role: 'user',
          text: turn.transcript,
          timestamp: turn.timestamp,
          languageCode: turn.spokenLanguageCode,
          inputMode: 'voice',
        },
        {
          id: `msg-a-${Date.now() + 1}`,
          role: 'assistant',
          text: turn.answer,
          timestamp: turn.timestamp,
          languageCode: turn.responseLanguageCode,
        },
      ];
      setSessions((prev) => [fresh, ...prev]);
      setActiveSessionId(fresh.id);
      setActiveView('tutor');
    },
    [handleStopAudio, preferences.depth, preferences.role, preferences.stepByStep, preferences.subject]
  );

  const handleExecuteVoiceCommand = useCallback(
    (action: VoiceCommandAction) => {
      showNotice(action.label);
      switch (action.kind) {
        case 'new_chat':
          handleNewChat();
          break;
        case 'navigate':
          if (action.studioType) setPendingStudioType(action.studioType);
          setActiveView(action.view);
          break;
        case 'search':
          setPendingSearchQuery(action.query);
          setActiveView('search');
          break;
        case 'ask':
          setActiveView('tutor');
          handleSendMessage(action.prompt, { inputMode: 'voice' });
          break;
        case 'open_settings':
          setSettingsOpen(true);
          break;
        case 'set_theme':
          updatePreferences({ theme: action.theme });
          break;
        case 'stop_audio':
          handleStopAudio();
          break;
        case 'read_last': {
          const lastAssistant = [...activeSession.messages]
            .reverse()
            .find((m) => m.role === 'assistant' && m.text && !m.error);
          if (lastAssistant) {
            void handlePlayAudio(lastAssistant.text, lastAssistant.id, lastAssistant.languageCode);
          } else {
            showNotice('There is no answer to read aloud yet.');
          }
          break;
        }
      }
    },
    [
      activeSession.messages,
      handleNewChat,
      handlePlayAudio,
      handleSendMessage,
      handleStopAudio,
      showNotice,
      updatePreferences,
    ]
  );

  const headerTitle =
    activeView === 'tutor' && activeSession.messages.length > 0
      ? activeSession.title
      : VIEW_TITLES[activeView];

  return (
    <div className="sahi-app-shell flex min-h-screen w-full text-[#0F172A] dark:text-[#F1F5F9]">
      <Sidebar
        open={sidebarOpen}
        mobileOpen={mobileMenuOpen}
        activeView={activeView}
        sessions={sessions}
        activeSessionId={activeSession.id}
        preferences={preferences}
        onCloseMobile={() => setMobileMenuOpen(false)}
        onNavigate={(view) => setActiveView(view)}
        onNewChat={handleNewChat}
        onSelectSession={(id) => {
          setActiveSessionId(id);
          setActiveView('tutor');
        }}
        onDeleteSession={handleDeleteSession}
        onOpenSettings={() => setSettingsOpen(true)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Slim, user-friendly top bar */}
        <header className="no-print sticky top-0 z-20 flex h-14 items-center justify-between gap-3 border-b border-[#DFE4EE] bg-white/85 px-3 sm:px-5 backdrop-blur-md dark:border-[#1E2B45] dark:bg-[#0B1120]/85">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                if (window.innerWidth < 1024) {
                  setMobileMenuOpen(true);
                } else {
                  setSidebarOpen((v) => !v);
                }
              }}
              aria-label="Toggle sidebar"
              className="rounded-lg p-2 text-[#475569] hover:bg-[#EDF1F7] hover:text-[#0F172A] dark:text-[#CBD5E1] dark:hover:bg-[#16233E] dark:hover:text-white cursor-pointer"
            >
              <PanelLeft className="h-4 w-4" />
            </button>
            <span className="truncate text-sm font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
              {headerTitle}
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <label className="hidden sm:flex items-center">
              <span className="sr-only">Choose language</span>
              <select
                value={preferences.languageCode}
                onChange={(e) => updatePreferences({ languageCode: e.target.value })}
                aria-label="Preferred language"
                className="max-w-[165px] rounded-lg border border-[#DFE4EE] bg-[#F4F6FA] px-2.5 py-1.5 text-xs font-medium text-[#0F172A] focus:border-[#2563EB] dark:border-[#1E2D4A] dark:bg-[#131E35] dark:text-[#F1F5F9]"
              >
                {LANGUAGES.map((lang) => (
                  <option key={lang.code} value={lang.code}>
                    {lang.nativeName === lang.name ? lang.name : `${lang.nativeName} (${lang.name})`}
                  </option>
                ))}
              </select>
            </label>

            <button
              type="button"
              onClick={() => {
                handleStopAudio();
                setActiveView('voice');
              }}
              aria-label="Open voice assistant"
              title="Talk aloud with Sahi"
              className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                activeView === 'voice'
                  ? 'border-[#2563EB] bg-[#EFF6FF] text-[#1D4ED8] dark:border-[#60A5FA] dark:bg-[#16233E] dark:text-[#93C5FD]'
                  : 'border-[#DFE4EE] bg-white text-[#1D4ED8] hover:bg-[#EFF6FF] dark:border-[#1E2D4A] dark:bg-[#131E35] dark:text-[#60A5FA] dark:hover:bg-[#16233E]'
              }`}
            >
              <AudioLines className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Voice Assistant</span>
            </button>

            <button
              type="button"
              onClick={() => setVoiceCmdOpen(true)}
              aria-label="Voice commands"
              title="Browse and control Sahi by voice"
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#DFE4EE] bg-white px-2.5 py-1.5 text-xs font-medium text-[#334155] hover:bg-[#EDF1F7] dark:border-[#1E2D4A] dark:bg-[#131E35] dark:text-[#E2E8F0] dark:hover:bg-[#1B2B4B] transition-colors cursor-pointer"
            >
              <Mic className="h-3.5 w-3.5" />
              <span className="hidden md:inline">Voice Commands</span>
            </button>

            <button
              type="button"
              onClick={() =>
                updatePreferences({ theme: preferences.theme === 'dark' ? 'light' : 'dark' })
              }
              aria-label={
                preferences.theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'
              }
              title={preferences.theme === 'dark' ? 'Light mode' : 'Dark mode'}
              className="rounded-lg border border-[#DFE4EE] bg-white p-2 text-[#475569] hover:bg-[#EDF1F7] hover:text-[#0F172A] dark:border-[#1E2D4A] dark:bg-[#131E35] dark:text-[#CBD5E1] dark:hover:bg-[#1B2B4B] dark:hover:text-white transition-colors cursor-pointer"
            >
              {preferences.theme === 'dark' ? (
                <Sun className="h-4 w-4" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
            </button>
          </div>
        </header>

        {/* Main Workspace View */}
        <main className="flex flex-1 flex-col min-w-0">
          {activeView === 'tutor' && (
            <ChatWorkspace
              session={activeSession}
              preferences={preferences}
              isStreaming={isStreaming}
              onUpdateRole={(role: EducationRole) => updatePreferences({ role })}
              onSendMessage={handleSendMessage}
              onRegenerateMessage={handleRegenerateMessage}
              onStopStreaming={handleStopStreaming}
              onOpenVoiceAssistant={() => setActiveView('voice')}
              onSaveExplanation={handleSaveExplanation}
              savedMessageIds={savedIds}
              getAudioStatus={getAudioStatus}
              onPlayAudio={handlePlayAudio}
              onPauseAudio={handlePauseAudio}
              onStopAudio={handleStopAudio}
            />
          )}

          {activeView === 'search' && (
            <SmartSearchView
              preferences={preferences}
              entries={searchEntries}
              pendingQuery={pendingSearchQuery}
              onConsumePendingQuery={() => setPendingSearchQuery(undefined)}
              onAddEntry={(entry) => setSearchEntries((prev) => [...prev, entry])}
              onSaveEntry={handleSaveSearchEntry}
              onContinueInChat={handleContinueSearchInChat}
              savedIds={savedIds}
              getAudioStatus={getAudioStatus}
              onPlayAudio={handlePlayAudio}
              onPauseAudio={handlePauseAudio}
              onStopAudio={handleStopAudio}
            />
          )}

          {activeView === 'voice' && (
            <VoiceLabView
              defaultRole={preferences.role}
              defaultSubject={preferences.subject}
              defaultLanguageCode={preferences.languageCode}
              defaultVoice={preferences.voice}
              turns={voiceTurns}
              onAddTurn={(turn) => setVoiceTurns((prev) => [...prev, turn])}
              onSaveTurn={handleSaveVoiceTurn}
              onContinueInChat={handleContinueVoiceInChat}
              onClearTurns={() => {
                setVoiceTurns([]);
                showNotice('Voice conversation history cleared.');
              }}
              onStopGlobalAudio={handleStopAudio}
              savedTurnIds={savedIds}
            />
          )}

          {activeView === 'studio' && (
            <StudioView
              defaultRole={preferences.role}
              defaultSubject={preferences.subject}
              defaultLanguageCode={preferences.languageCode}
              initialType={pendingStudioType}
              onConsumeInitialType={() => setPendingStudioType(undefined)}
              onSaveToLibrary={(item) => {
                setLibraryItems((prev) => [item, ...prev]);
                showNotice('Resource saved to your Library.');
              }}
              getAudioStatus={getAudioStatus}
              onPlayAudio={handlePlayAudio}
              onPauseAudio={handlePauseAudio}
              onStopAudio={handleStopAudio}
            />
          )}

          {activeView === 'library' && (
            <LibraryView
              items={libraryItems}
              onDeleteItem={(id) => {
                if (audioState.id === id) {
                  handleStopAudio();
                }
                setLibraryItems((prev) => prev.filter((item) => item.id !== id));
              }}
              getAudioStatus={getAudioStatus}
              onPlayAudio={handlePlayAudio}
              onPauseAudio={handlePauseAudio}
              onStopAudio={handleStopAudio}
              onOpenStudio={() => setActiveView('studio')}
            />
          )}
        </main>
      </div>

      {/* Modals */}
      <SettingsModal
        open={settingsOpen}
        preferences={preferences}
        onUpdate={updatePreferences}
        onClose={() => setSettingsOpen(false)}
      />

      <VoiceCommandModal
        open={voiceCmdOpen}
        languageCode={preferences.languageCode}
        onClose={() => setVoiceCmdOpen(false)}
        onExecute={handleExecuteVoiceCommand}
      />

      {/* Subtle transient feedback banner */}
      {notice && (
        <div
          role="status"
          aria-live="polite"
          className="no-print fixed bottom-5 right-5 z-50 flex items-center gap-2.5 rounded-xl border border-[#1E3A8A]/30 bg-[#0F172A] px-4 py-2.5 text-xs font-medium text-white shadow-lg dark:border-[#60A5FA]/30 dark:bg-[#16233E]"
        >
          <span>{notice}</span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            aria-label="Dismiss notification"
            className="rounded p-0.5 text-slate-300 hover:text-white cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}
