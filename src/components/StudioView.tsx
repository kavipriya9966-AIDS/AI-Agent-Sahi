import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { FilePlus2, Loader2 } from 'lucide-react';
import { LANGUAGES, ROLES, STUDIO_TYPES, SUBJECTS } from '../data/catalog';
import type {
  EducationRole,
  LibraryItem,
  StudioResourceType,
  StructuredResource,
} from '../types';
import { generateStudioResource } from '../utils/api';
import {
  formatResourceToMarkdown,
  getLanguageByCode,
  validateStudioTopic,
} from '../utils/eduLogic';
import { downloadTextFile, slugifyFilename } from '../utils/media';
import { ResourceViewer } from './ResourceViewer';

const STUDIO_IMAGE_PATH = '/src/assets/images/edu_studio_desk_1797789252981.jpg';

interface StudioViewProps {
  defaultRole: EducationRole;
  defaultSubject: string;
  defaultLanguageCode: string;
  initialType?: StudioResourceType;
  onConsumeInitialType?: () => void;
  onSaveToLibrary: (item: LibraryItem) => void;
  getAudioStatus: (id: string) => 'idle' | 'loading' | 'playing' | 'paused';
  onPlayAudio: (text: string, id: string, languageCode: string) => void;
  onPauseAudio: () => void;
  onStopAudio: () => void;
}

interface GeneratedState {
  id: string;
  type: StudioResourceType;
  topic: string;
  role: EducationRole;
  subject: string;
  languageCode: string;
  resource: StructuredResource;
  saved: boolean;
}

export function StudioView({
  defaultRole,
  defaultSubject,
  defaultLanguageCode,
  initialType,
  onConsumeInitialType,
  onSaveToLibrary,
  getAudioStatus,
  onPlayAudio,
  onPauseAudio,
  onStopAudio,
}: StudioViewProps) {
  const [resourceType, setResourceType] = useState<StudioResourceType>(initialType ?? 'lesson_plan');
  const [topic, setTopic] = useState('');
  const [role, setRole] = useState<EducationRole>(defaultRole);
  const [subject, setSubject] = useState(defaultSubject);
  const [languageCode, setLanguageCode] = useState(defaultLanguageCode);
  const [difficulty, setDifficulty] = useState('Intermediate');
  const [count, setCount] = useState(5);
  const [duration, setDuration] = useState(45);
  const [notes, setNotes] = useState('');

  const [validationError, setValidationError] = useState<string | null>(null);
  const [apiError, setApiError] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [generated, setGenerated] = useState<GeneratedState | null>(null);
  const [copied, setCopied] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    if (initialType) {
      setResourceType(initialType);
      onConsumeInitialType?.();
    }
  }, [initialType, onConsumeInitialType]);

  useEffect(() => {
    setRole(defaultRole);
  }, [defaultRole]);

  useEffect(() => {
    setSubject(defaultSubject);
  }, [defaultSubject]);

  useEffect(() => {
    setLanguageCode(defaultLanguageCode);
  }, [defaultLanguageCode]);

  const selectedTypeMeta = STUDIO_TYPES.find((t) => t.id === resourceType) ?? STUDIO_TYPES[0];
  const currentLanguage = getLanguageByCode(languageCode);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const error = validateStudioTopic(topic);
    if (error) {
      setValidationError(error);
      return;
    }

    setValidationError(null);
    setApiError(null);
    setIsGenerating(true);

    try {
      const { resource } = await generateStudioResource({
        type: resourceType,
        topic: topic.trim(),
        role,
        subject,
        languageName: currentLanguage.name,
        difficulty,
        count,
        duration,
        notes: notes.trim(),
      });

      setCopied(false);
      setGenerated({
        id: `studio-${Date.now()}`,
        type: resourceType,
        topic: topic.trim(),
        role,
        subject,
        languageCode,
        resource,
        saved: false,
      });
    } catch (err) {
      setApiError(
        err instanceof Error
          ? err.message
          : 'Could not generate the resource right now. Please try again.'
      );
    } finally {
      setIsGenerating(false);
    }
  };

  const handleSave = () => {
    if (!generated || generated.saved) return;
    onSaveToLibrary({
      id: generated.id,
      type: generated.type,
      title: generated.resource.title,
      summary: generated.resource.summary,
      subject: generated.subject,
      role: generated.role,
      languageCode: generated.languageCode,
      createdAt: new Date().toISOString(),
      resource: generated.resource,
    });
    setGenerated((prev) => (prev ? { ...prev, saved: true } : null));
  };

  const handleCopy = async () => {
    if (!generated) return;
    const md = formatResourceToMarkdown({
      title: generated.resource.title,
      type: generated.type,
      subject: generated.subject,
      role: generated.role,
      summary: generated.resource.summary,
      resource: generated.resource,
    });
    try {
      await navigator.clipboard.writeText(md);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setApiError('Unable to copy to clipboard.');
    }
  };

  const handleDownload = () => {
    if (!generated) return;
    const md = formatResourceToMarkdown({
      title: generated.resource.title,
      type: generated.type,
      subject: generated.subject,
      role: generated.role,
      summary: generated.resource.summary,
      resource: generated.resource,
    });
    downloadTextFile(`${slugifyFilename(generated.resource.title)}.md`, md);
  };

  const fieldClass =
    'mt-1 w-full rounded-lg border border-[#C6D0E1] bg-white px-3 py-2 text-sm text-[#0F172A] focus:border-[#2563EB] dark:border-[#243554] dark:bg-[#0B1120] dark:text-[#F1F5F9]';

  return (
    <div className="mx-auto w-full max-w-[1360px] px-4 py-6 sm:px-8 sm:py-8 space-y-8">
      {/* Midnight-sapphire Studio Hero */}
      <section className="sahi-hero-panel grid gap-0 overflow-hidden rounded-2xl border border-white/10 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,0.6fr)]">
        <div className="flex flex-col justify-center p-6 sm:p-8 text-white">
          <p className="text-xs font-medium text-[#93C5FD]">
            Teaching & Academic Studio
            <span className="mx-2 text-white/30" aria-hidden="true">·</span>
            Print-ready in 30+ languages
          </p>
          <h1 className="font-display mt-2 text-3xl font-semibold tracking-tight">
            Prepare lessons, quizzes, and study guides
          </h1>
          <p className="mt-2.5 max-w-[60ch] text-sm sm:text-base text-slate-300 leading-relaxed">
            Built for teachers, lecturers, professors, and students. Generate structured lesson plans, interactive MCQs, worksheets, exam papers, and notes with answer keys and rubrics.
          </p>
        </div>
        <div className="relative hidden lg:block bg-[#0B1221]">
          {!imgFailed ? (
            <>
              <img
                src={STUDIO_IMAGE_PATH}
                alt="Overhead view of neat academic lesson materials, compass, and pen"
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className="h-full w-full object-cover opacity-85"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#0E1B36]/80 via-[#0E1B36]/20 to-transparent"
              />
            </>
          ) : (
            <div className="h-full w-full bg-gradient-to-br from-[#0F244A] to-[#091020]" />
          )}
        </div>
      </section>

      {/* Main split: Configuration form + Output Preview */}
      <div className="grid items-start gap-8 lg:grid-cols-[380px_minmax(0,1fr)]">
        <form
          onSubmit={handleSubmit}
          noValidate
          className="rounded-2xl border border-[#DFE4EE] bg-white p-5 sm:p-6 shadow-xs space-y-5 dark:border-[#1E2D4A] dark:bg-[#0E1628]"
        >
          <div>
            <p className="text-xs font-semibold text-[#334155] dark:text-[#CBD5E1]">Resource Type</p>
            <div className="mt-2.5 grid grid-cols-2 gap-2">
              {STUDIO_TYPES.map((item) => {
                const active = resourceType === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setResourceType(item.id)}
                    aria-pressed={active}
                    className={`rounded-lg border px-3 py-2 text-left text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                      active
                        ? 'border-[#1D4ED8] bg-[#EFF6FF] text-[#1E3A8A] dark:border-[#60A5FA] dark:bg-[#16233E] dark:text-[#93C5FD]'
                        : 'border-[#DFE4EE] bg-white text-[#334155] hover:bg-[#F4F6FA] dark:border-[#1E2D4A] dark:bg-[#0B1120] dark:text-[#CBD5E1] dark:hover:bg-[#131E35]'
                    }`}
                  >
                    {item.shortLabel}
                  </button>
                );
              })}
            </div>
            <p className="mt-2 text-xs text-[#64748B] dark:text-[#94A3B8]">{selectedTypeMeta.description}</p>
          </div>

          <div>
            <label htmlFor="studio-topic" className="block text-xs font-semibold text-[#334155] dark:text-[#CBD5E1]">
              Topic or learning objective
            </label>
            <input
              id="studio-topic"
              type="text"
              value={topic}
              onChange={(e) => {
                setTopic(e.target.value);
                if (validationError) setValidationError(null);
              }}
              placeholder="e.g., Newton’s Laws, Python Recursion"
              aria-invalid={Boolean(validationError)}
              className={`mt-1.5 w-full rounded-lg border bg-white px-3.5 py-2.5 text-sm text-[#0F172A] focus:border-[#2563EB] dark:bg-[#0B1120] dark:text-[#F1F5F9] ${
                validationError
                  ? 'border-[#B91C1C] dark:border-[#EF4444]'
                  : 'border-[#C6D0E1] dark:border-[#243554]'
              }`}
            />
            {validationError && (
              <p role="alert" className="mt-1.5 text-xs text-[#B91C1C] dark:text-[#FCA5A5]">
                {validationError}
              </p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="block text-xs font-medium text-[#334155] dark:text-[#CBD5E1]">
              <span>Audience</span>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as EducationRole)}
                className={fieldClass}
              >
                {ROLES.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.shortLabel}
                  </option>
                ))}
              </select>
            </label>

            <label className="block text-xs font-medium text-[#334155] dark:text-[#CBD5E1]">
              <span>Difficulty</span>
              <select
                value={difficulty}
                onChange={(e) => setDifficulty(e.target.value)}
                className={fieldClass}
              >
                <option value="Beginner">Beginner</option>
                <option value="Intermediate">Intermediate</option>
                <option value="Advanced">Advanced</option>
                <option value="Graduate / Research">Graduate</option>
              </select>
            </label>
          </div>

          <label className="block text-xs font-medium text-[#334155] dark:text-[#CBD5E1]">
            <span>Subject</span>
            <select
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className={fieldClass}
            >
              {SUBJECTS.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </label>

          <label className="block text-xs font-medium text-[#334155] dark:text-[#CBD5E1]">
            <span>Output language</span>
            <select
              value={languageCode}
              onChange={(e) => setLanguageCode(e.target.value)}
              className={fieldClass}
            >
              {LANGUAGES.map((lang) => (
                <option key={lang.code} value={lang.code}>
                  {lang.nativeName === lang.name ? lang.name : `${lang.nativeName} (${lang.name})`}
                </option>
              ))}
            </select>
          </label>

          {resourceType === 'lesson_plan' && (
            <label className="block text-xs font-medium text-[#334155] dark:text-[#CBD5E1]">
              <span>
                Class duration (minutes):{' '}
                <strong className="font-mono-num text-[#0F172A] dark:text-[#F8FAFC]">{duration}</strong>
              </span>
              <input
                type="range"
                min={20}
                max={120}
                step={5}
                value={duration}
                onChange={(e) => setDuration(Number(e.target.value))}
                className="mt-2 w-full accent-[#1D4ED8]"
              />
            </label>
          )}

          {(resourceType === 'quiz' || resourceType === 'worksheet') && (
            <label className="block text-xs font-medium text-[#334155] dark:text-[#CBD5E1]">
              <span>
                Number of items:{' '}
                <strong className="font-mono-num text-[#0F172A] dark:text-[#F8FAFC]">{count}</strong>
              </span>
              <input
                type="range"
                min={3}
                max={10}
                step={1}
                value={count}
                onChange={(e) => setCount(Number(e.target.value))}
                className="mt-2 w-full accent-[#1D4ED8]"
              />
            </label>
          )}

          <label className="block text-xs font-medium text-[#334155] dark:text-[#CBD5E1]">
            <span>Optional curriculum instructions</span>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Include a real-world lab activity, avoid calculus, align with grade 9 standards..."
              className={fieldClass}
            />
          </label>

          {apiError && (
            <p
              role="alert"
              className="rounded-lg bg-[#FEF2F2] px-3.5 py-2.5 text-xs text-[#B91C1C] dark:bg-[#2A1215] dark:text-[#FCA5A5]"
            >
              {apiError}
            </p>
          )}

          <button
            type="submit"
            disabled={isGenerating}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#1E3A8A] to-[#2563EB] px-4 py-2.5 text-sm font-medium text-white hover:from-[#1D4ED8] hover:to-[#3B82F6] transition-all cursor-pointer disabled:opacity-60"
          >
            {isGenerating ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Generating {selectedTypeMeta.shortLabel}…
              </>
            ) : (
              <>
                <FilePlus2 className="h-4 w-4" />
                Generate {selectedTypeMeta.label}
              </>
            )}
          </button>
        </form>

        {/* Preview Stage */}
        <div className="min-w-0">
          {isGenerating ? (
            <div
              role="status"
              aria-live="polite"
              className="flex min-h-[420px] flex-col items-center justify-center rounded-2xl border border-[#BFDBFE] bg-[#EFF6FF]/60 p-8 text-center dark:border-[#1E3A8A] dark:bg-[#101C36]"
            >
              <Loader2 className="h-7 w-7 animate-spin text-[#1D4ED8] dark:text-[#60A5FA]" />
              <h2 className="font-display mt-4 text-xl font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
                Building your {selectedTypeMeta.label.toLowerCase()}…
              </h2>
              <p className="mt-2 max-w-md text-sm text-[#475569] dark:text-[#CBD5E1]">
                Structuring objectives, examples, and answer keys in {currentLanguage.name}.
              </p>
            </div>
          ) : generated ? (
            <ResourceViewer
              key={generated.id}
              id={generated.id}
              title={generated.resource.title}
              type={generated.type}
              subject={generated.subject}
              role={generated.role}
              summary={generated.resource.summary}
              languageCode={generated.languageCode}
              resource={generated.resource}
              onSave={handleSave}
              isSaved={generated.saved}
              onCopy={handleCopy}
              copied={copied}
              onDownload={handleDownload}
              audioStatus={getAudioStatus(generated.id)}
              onPlayAudio={(text) => onPlayAudio(text, generated.id, generated.languageCode)}
              onPauseAudio={onPauseAudio}
              onStopAudio={onStopAudio}
            />
          ) : (
            <div className="flex min-h-[420px] flex-col items-center justify-center rounded-2xl border border-dashed border-[#C6D0E1] bg-white/70 p-8 text-center dark:border-[#1E2D4A] dark:bg-[#0E1628]/70">
              <h2 className="font-display text-xl font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
                Your generated {selectedTypeMeta.label.toLowerCase()} will appear here
              </h2>
              <p className="mt-2 max-w-md text-sm text-[#475569] dark:text-[#94A3B8]">
                Enter a topic on the left and choose your language, subject, and audience level. Save it to your Library, listen aloud, download, or print.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
