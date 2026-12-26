import { useEffect, useRef, useState } from 'react';
import type { ChangeEvent } from 'react';
import {
  Bookmark,
  Check,
  Loader2,
  Mic,
  Square,
  Upload,
  Volume2,
} from 'lucide-react';
import { LANGUAGES, ROLES, SUBJECTS, VOICE_OPTIONS } from '../data/catalog';
import type { EducationRole, VoiceId, VoiceTurn } from '../types';
import { askTutorUnary, synthesizeSpeech, transcribeAudioBlob } from '../utils/api';
import { getLanguageByCode, isRtlLanguage } from '../utils/eduLogic';
import { blobToBase64, createSafeMediaRecorder } from '../utils/media';
import { MarkdownContent } from './MarkdownContent';

const VOICE_IMAGE_PATH = '/src/assets/images/sahi_voice_orb_1797789781752.jpg';

type VoiceStageState =
  | 'idle'
  | 'recording'
  | 'transcribing'
  | 'thinking'
  | 'speaking_prep'
  | 'error';

interface VoiceLabViewProps {
  defaultRole: EducationRole;
  defaultSubject: string;
  defaultLanguageCode: string;
  defaultVoice?: VoiceId;
  turns: VoiceTurn[];
  onAddTurn: (turn: VoiceTurn) => void;
  onSaveTurn: (turn: VoiceTurn) => void;
  savedTurnIds: Set<string>;
}

export function VoiceLabView({
  defaultRole,
  defaultSubject,
  defaultLanguageCode,
  defaultVoice = 'Kore',
  turns,
  onAddTurn,
  onSaveTurn,
  savedTurnIds,
}: VoiceLabViewProps) {
  const [role, setRole] = useState<EducationRole>(defaultRole);
  const [subject, setSubject] = useState(defaultSubject);
  const [spokenLang, setSpokenLang] = useState<string>('auto');
  const [replyLang, setReplyLang] = useState<string>(defaultLanguageCode);
  const [voice, setVoice] = useState<string>(defaultVoice);
  const [autoSpeak, setAutoSpeak] = useState(true);
  const [stage, setStage] = useState<VoiceStageState>('idle');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [waveImgFailed, setWaveImgFailed] = useState(false);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [levels, setLevels] = useState<number[]>(() => Array.from({ length: 18 }, () => 0.22));

  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const streamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number | null>(null);
  const uploadInputRef = useRef<HTMLInputElement | null>(null);
  const activeAudioRef = useRef<HTMLAudioElement | null>(null);
  const mountedRef = useRef(true);

  const replyLangObj = getLanguageByCode(replyLang);

  useEffect(() => {
    setRole(defaultRole);
  }, [defaultRole]);

  useEffect(() => {
    setSubject(defaultSubject);
  }, [defaultSubject]);

  useEffect(() => {
    setReplyLang(defaultLanguageCode);
  }, [defaultLanguageCode]);

  useEffect(() => {
    setVoice(defaultVoice);
  }, [defaultVoice]);

  const cleanupMedia = () => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => undefined);
      audioCtxRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (mountedRef.current) {
      setLevels(Array.from({ length: 18 }, () => 0.22));
    }
  };

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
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
      cleanupMedia();
      activeAudioRef.current?.pause();
    };
  }, []);

  const processAudioInput = async (audioBase64: string, mimeType: string) => {
    setErrorMsg(null);
    setStage('transcribing');

    try {
      const hint = spokenLang === 'auto' ? 'Auto-detect' : getLanguageByCode(spokenLang).name;
      const transcript = await transcribeAudioBlob({
        audioBase64,
        mimeType,
        languageHint: hint,
      });

      setStage('thinking');
      const answer = await askTutorUnary({
        question: transcript,
        history: turns.slice(-4).flatMap((t) => [
          { role: 'user' as const, text: t.transcript },
          { role: 'assistant' as const, text: t.answer },
        ]),
        role,
        subject,
        languageName: replyLangObj.name,
        depth: 'standard',
        stepByStep: true,
        responseMode: 'voice',
      });

      let audioUrl: string | undefined;
      if (autoSpeak) {
        setStage('speaking_prep');
        try {
          const tts = await synthesizeSpeech({
            text: answer,
            languageCode: replyLangObj.speechLocale,
            voice,
          });
          audioUrl = tts.audioUrl;
          const player = new Audio(audioUrl);
          activeAudioRef.current?.pause();
          activeAudioRef.current = player;
          player.play().catch(() => undefined);
        } catch {
          // Keep written explanation visible even if TTS fails
        }
      }

      const newTurn: VoiceTurn = {
        id: `vt-${Date.now()}`,
        spokenLanguageCode: spokenLang === 'auto' ? replyLang : spokenLang,
        responseLanguageCode: replyLang,
        transcript,
        answer,
        timestamp: new Date().toISOString(),
        audioUrl,
      };
      onAddTurn(newTurn);
      setStage('idle');
    } catch (err) {
      setStage('error');
      setErrorMsg(err instanceof Error ? err.message : 'Something went wrong processing your voice question.');
    }
  };

  const handleToggleRecord = async () => {
    setErrorMsg(null);

    if (stage === 'recording') {
      recorderRef.current?.stop();
      return;
    }

    if (stage !== 'idle' && stage !== 'error') {
      return;
    }

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setStage('error');
      setErrorMsg('Your browser does not support microphone recording. Use Upload Audio instead.');
      return;
    }

    try {
      activeAudioRef.current?.pause();
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const { recorder, mimeType } = createSafeMediaRecorder(stream);
      chunksRef.current = [];

      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        const ctx = new AudioCtx();
        const source = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 64;
        source.connect(analyser);
        audioCtxRef.current = ctx;

        const data = new Uint8Array(analyser.frequencyBinCount);
        const tick = () => {
          analyser.getByteFrequencyData(data);
          const next = Array.from({ length: 18 }, (_, idx) => {
            const sample = data[idx % data.length] ?? 0;
            return Math.max(0.16, Math.min(1, sample / 175));
          });
          setLevels(next);
          rafRef.current = requestAnimationFrame(tick);
        };
        rafRef.current = requestAnimationFrame(tick);
      }

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };

      recorder.onstop = async () => {
        cleanupMedia();
        if (!mountedRef.current) return;
        const blob = new Blob(chunksRef.current, { type: mimeType });
        if (blob.size < 256) {
          setStage('error');
          setErrorMsg('The recording was too short. Please try again.');
          return;
        }
        try {
          const base64 = await blobToBase64(blob);
          await processAudioInput(base64, mimeType);
        } catch {
          if (mountedRef.current) {
            setStage('error');
            setErrorMsg('Could not read the recorded audio. Please try again.');
          }
        }
      };

      recorderRef.current = recorder;
      recorder.start();
      setStage('recording');
    } catch {
      cleanupMedia();
      setStage('error');
      setErrorMsg('Microphone permission was denied. Enable microphone access or upload an audio clip.');
    }
  };

  const handleUploadAudio = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';

    if (!file.type.startsWith('audio/')) {
      setStage('error');
      setErrorMsg('Please select an audio file (.mp3, .wav, .m4a, .webm, or .ogg).');
      return;
    }

    try {
      const base64 = await blobToBase64(file);
      await processAudioInput(base64, file.type);
    } catch {
      setStage('error');
      setErrorMsg('Failed to read the uploaded audio file.');
    }
  };

  const handlePreviewVoice = async () => {
    setPreviewLoading(true);
    setErrorMsg(null);
    try {
      const localizedSamples: Record<string, string> = {
        en: 'Hello, I am Sahi. Ask me any question and we will walk through it step by step.',
        es: 'Hola, soy Sahi. Hazme cualquier pregunta y la explicaremos paso a paso.',
        fr: 'Bonjour, je suis Sahi. Posez-moi n’importe quelle question et nous l’expliquerons étape par étape.',
        de: 'Hallo, ich bin Sahi. Stell mir eine Frage und wir erklären sie Schritt für Schritt.',
        hi: 'नमस्ते, मैं सही हूँ। कोई भी सवाल पूछिए, हम उसे चरण-दर-चरण समझेंगे।',
        ta: 'வணக்கம், நான் சஹி. எந்தக் கேள்வியையும் கேளுங்கள், படிப்படியாக விளக்குகிறேன்.',
        te: 'నమస్కారం, నేను సహి. ఏ ప్రశ్ననైనా అడగండి, దశల వారీగా వివరిస్తాను.',
        ar: 'مرحباً، أنا ساهي. اسألني أي سؤال وسنشرحه خطوة بخطوة.',
        zh: '你好，我是 Sahi。请随时提问，我会一步步为你讲解。',
        ja: 'こんにちは、Sahiです。何でも質問してください。一歩ずつ分かりやすく説明します。',
        pt: 'Olá, eu sou Sahi. Faça qualquer pergunta e vamos explicar passo a passo.',
      };
      const sampleText =
        localizedSamples[replyLang] ??
        `Hello, I am Sahi, ready to help you learn clearly in ${replyLangObj.name}.`;
      const res = await synthesizeSpeech({
        text: sampleText,
        languageCode: replyLangObj.speechLocale,
        voice,
      });
      activeAudioRef.current?.pause();
      const player = new Audio(res.audioUrl);
      activeAudioRef.current = player;
      await player.play();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Voice preview failed.');
    } finally {
      setPreviewLoading(false);
    }
  };

  const stageLabel: Record<VoiceStageState, string> = {
    idle: 'Ready to listen',
    recording: 'Listening — speak your question clearly',
    transcribing: 'Recognizing your speech across languages…',
    thinking: 'Preparing your step-by-step explanation…',
    speaking_prep: 'Generating Sahi’s spoken reply…',
    error: 'Action needed',
  };

  const selectDark =
    'mt-1.5 w-full rounded-lg border border-white/15 bg-[#0F1B33] px-3 py-2 text-sm text-white focus:border-[#60A5FA]';

  return (
    <div className="mx-auto w-full max-w-[1200px] px-4 py-6 sm:px-8 sm:py-8 space-y-8">
      {/* Dramatic Midnight-Sapphire Intro & Controls */}
      <section className="sahi-hero-panel grid overflow-hidden rounded-2xl border border-white/10 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,0.75fr)]">
        <div className="flex flex-col justify-between gap-6 p-6 sm:p-8">
          <div>
            <p className="text-xs font-medium text-[#93C5FD]">
              Multilingual Voice Interaction
              <span className="mx-2 text-white/30" aria-hidden="true">·</span>
              Auto-detect or cross-lingual
            </p>
            <h1 className="font-display mt-2 text-3xl font-semibold tracking-tight text-white">
              Speak naturally with Sahi
            </h1>
            <p className="mt-2.5 max-w-[56ch] text-sm sm:text-base text-slate-300 leading-relaxed">
              Ask academic questions aloud in your preferred language—or speak in one language and hear Sahi explain it step by step in another.
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block text-xs font-medium text-slate-300">
              <span>Spoken input language</span>
              <select
                value={spokenLang}
                onChange={(e) => setSpokenLang(e.target.value)}
                className={selectDark}
              >
                <option value="auto">Auto-detect any language</option>
                {LANGUAGES.map((lang) => (
                  <option key={lang.code} value={lang.code}>
                    {lang.nativeName === lang.name ? lang.name : `${lang.nativeName} (${lang.name})`}
                  </option>
                ))}
              </select>
            </label>

            <label className="block text-xs font-medium text-slate-300">
              <span>Sahi reply language</span>
              <select
                value={replyLang}
                onChange={(e) => setReplyLang(e.target.value)}
                className={selectDark}
              >
                {LANGUAGES.map((lang) => (
                  <option key={lang.code} value={lang.code}>
                    {lang.nativeName === lang.name ? lang.name : `${lang.nativeName} (${lang.name})`}
                  </option>
                ))}
              </select>
            </label>

            <label className="block text-xs font-medium text-slate-300">
              <span>Education level</span>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as EducationRole)}
                className={selectDark}
              >
                {ROLES.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="block text-xs font-medium text-slate-300">
              <span>Subject</span>
              <select
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className={selectDark}
              >
                {SUBJECTS.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>

        {/* Luminous cerulean acoustic sculpture */}
        <div className="relative min-h-[220px] bg-[#0B1221] border-t border-white/10 lg:border-t-0 lg:border-l">
          {!waveImgFailed ? (
            <img
              src={VOICE_IMAGE_PATH}
              alt="Luminous glass acoustic harmonic rings representing multilingual speech"
              referrerPolicy="no-referrer"
              onError={() => setWaveImgFailed(true)}
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="flex h-full min-h-[220px] items-center justify-center bg-gradient-to-br from-[#0F244A] to-[#091020] p-6">
              <span className="font-display text-lg text-[#93C5FD]">Voice Lab</span>
            </div>
          )}
        </div>
      </section>

      {/* Deep Midnight Voice Console */}
      <section className="sahi-voice-console rounded-2xl border border-white/10 p-6 sm:p-10 text-center text-white">
        <div
          aria-hidden="true"
          className="mx-auto mb-6 flex h-16 max-w-sm items-end justify-center gap-1.5"
        >
          {levels.map((level, idx) => (
            <span
              key={idx}
              style={{ transform: `scaleY(${stage === 'recording' ? level : 0.24})` }}
              className={`h-16 w-1.5 origin-bottom rounded-full transition-transform duration-100 ${
                stage === 'recording'
                  ? 'bg-gradient-to-t from-[#2563EB] to-[#38BDF8]'
                  : 'bg-white/25'
              }`}
            />
          ))}
        </div>

        <p
          role="status"
          aria-live="polite"
          className={`text-sm font-medium ${
            stage === 'error'
              ? 'text-[#FCA5A5]'
              : stage === 'recording'
              ? 'text-[#7DD3FC]'
              : 'text-slate-200'
          }`}
        >
          {stageLabel[stage]}
        </p>

        {errorMsg && (
          <p role="alert" className="mx-auto mt-3 max-w-lg rounded-lg border border-[#7F1D1D] bg-[#2A1215] px-4 py-2.5 text-xs text-[#FCA5A5]">
            {errorMsg}
          </p>
        )}

        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={handleToggleRecord}
            disabled={stage === 'transcribing' || stage === 'thinking' || stage === 'speaking_prep'}
            className={`inline-flex items-center gap-2 whitespace-nowrap rounded-lg px-6 py-3 text-sm font-medium text-white shadow-sm transition-all cursor-pointer disabled:opacity-50 ${
              stage === 'recording'
                ? 'bg-[#DC2626] hover:bg-[#B91C1C]'
                : 'bg-gradient-to-r from-[#2563EB] to-[#0EA5E9] hover:from-[#1D4ED8] hover:to-[#0284C7]'
            }`}
          >
            {stage === 'transcribing' || stage === 'thinking' || stage === 'speaking_prep' ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : stage === 'recording' ? (
              <Square className="h-4 w-4 fill-current" />
            ) : (
              <Mic className="h-4 w-4" />
            )}
            {stage === 'recording'
              ? 'Stop & Send'
              : stage === 'transcribing' || stage === 'thinking' || stage === 'speaking_prep'
              ? 'Processing…'
              : 'Record Question'}
          </button>

          <input
            ref={uploadInputRef}
            type="file"
            accept="audio/*"
            onChange={handleUploadAudio}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => uploadInputRef.current?.click()}
            disabled={stage !== 'idle' && stage !== 'error'}
            className="inline-flex items-center gap-2 whitespace-nowrap rounded-lg border border-white/20 bg-white/5 px-5 py-3 text-sm font-medium text-white hover:bg-white/10 transition-colors cursor-pointer disabled:opacity-50"
          >
            <Upload className="h-4 w-4" />
            Upload Audio Clip
          </button>
        </div>

        <div className="mt-7 flex flex-wrap items-center justify-center gap-4 border-t border-white/10 pt-5 text-xs text-slate-300">
          <label className="flex items-center gap-2">
            <span>Voice</span>
            <select
              value={voice}
              onChange={(e) => setVoice(e.target.value)}
              className="rounded-lg border border-white/15 bg-[#0F1B33] px-2.5 py-1.5 text-xs font-medium text-white"
            >
              {VOICE_OPTIONS.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.label} — {v.tone}
                </option>
              ))}
            </select>
          </label>

          <button
            type="button"
            onClick={handlePreviewVoice}
            disabled={previewLoading}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-medium text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            {previewLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Volume2 className="h-3.5 w-3.5" />}
            Preview Voice
          </button>

          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={autoSpeak}
              onChange={(e) => setAutoSpeak(e.target.checked)}
              className="h-4 w-4 accent-[#38BDF8]"
            />
            <span>Play spoken reply automatically</span>
          </label>
        </div>
      </section>

      {/* Voice Conversation History */}
      <section className="space-y-4">
        <h2 className="font-display text-xl font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
          Voice Conversation History
        </h2>
        {turns.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#C6D0E1] bg-white/70 p-8 text-center dark:border-[#1E2D4A] dark:bg-[#0E1628]/70">
            <p className="text-sm text-[#475569] dark:text-[#94A3B8]">
              No voice questions yet. Record a question or upload an audio clip to see the transcript, Sahi’s step-by-step explanation, and playable audio here.
            </p>
          </div>
        ) : (
          <div className="space-y-5">
            {[...turns].reverse().map((turn) => {
              const saved = savedTurnIds.has(turn.id);
              const rtl = isRtlLanguage(turn.responseLanguageCode);
              return (
                <article
                  key={turn.id}
                  className="rounded-2xl border border-[#DFE4EE] bg-white p-6 space-y-4 shadow-xs dark:border-[#1E2D4A] dark:bg-[#0E1628]"
                >
                  <div className="border-b border-[#DFE4EE] pb-3.5 dark:border-[#1E2D4A]">
                    <p className="text-xs font-medium text-[#64748B] dark:text-[#94A3B8]">
                      You asked
                      <span className="mx-2" aria-hidden="true">·</span>
                      {getLanguageByCode(turn.responseLanguageCode).nativeName} reply
                    </p>
                    <p className="mt-1 text-base font-medium text-[#0F172A] dark:text-[#F8FAFC]">{turn.transcript}</p>
                  </div>

                  <div>
                    <p className="mb-2 text-xs font-semibold text-[#1D4ED8] dark:text-[#60A5FA]">Sahi</p>
                    <MarkdownContent content={turn.answer} rtl={rtl} />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#DFE4EE] pt-3.5 dark:border-[#1E2D4A]">
                    {turn.audioUrl ? (
                      <audio controls src={turn.audioUrl} className="h-9 max-w-full" />
                    ) : (
                      <span className="text-xs text-[#64748B] dark:text-[#94A3B8]">Audio reply disabled for this turn.</span>
                    )}

                    <button
                      type="button"
                      onClick={() => onSaveTurn(turn)}
                      disabled={saved}
                      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                        saved
                          ? 'border-[#A7F3D0] bg-[#ECFDF5] text-[#047857] dark:border-[#065F46] dark:bg-[#052E22] dark:text-[#6EE7B7]'
                          : 'border-[#DFE4EE] bg-white text-[#334155] hover:bg-[#EDF1F7] dark:border-[#1E2D4A] dark:bg-[#131E35] dark:text-[#E2E8F0] dark:hover:bg-[#1B2B4B]'
                      }`}
                    >
                      {saved ? <Check className="h-3.5 w-3.5" /> : <Bookmark className="h-3.5 w-3.5" />}
                      {saved ? 'Saved to Library' : 'Save to Library'}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
