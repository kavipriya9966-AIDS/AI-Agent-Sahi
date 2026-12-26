import { useEffect } from 'react';
import { Moon, Sun, X } from 'lucide-react';
import { LANGUAGES, ROLES, SUBJECTS, VOICE_OPTIONS } from '../data/catalog';
import type { DepthLevel, EducationRole, UserPreferences, VoiceId } from '../types';

interface SettingsModalProps {
  open: boolean;
  preferences: UserPreferences;
  onUpdate: (patch: Partial<UserPreferences>) => void;
  onClose: () => void;
}

export function SettingsModal({ open, preferences, onUpdate, onClose }: SettingsModalProps) {
  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open) return null;

  const fieldClass =
    'mt-1.5 w-full rounded-lg border border-[#C6D0E1] bg-white px-3 py-2 text-sm text-[#0F172A] focus:border-[#2563EB] dark:border-[#243554] dark:bg-[#0B1120] dark:text-[#F1F5F9]';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
      onClick={onClose}
    >
      <div
        className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-[#DFE4EE] bg-white p-6 shadow-2xl dark:border-[#1E2D4A] dark:bg-[#0E1628]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-[#DFE4EE] pb-4 dark:border-[#1E2D4A]">
          <div>
            <h2 id="settings-modal-title" className="font-display text-2xl font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
              Profile & Settings
            </h2>
            <p className="mt-1 text-xs text-[#64748B] dark:text-[#94A3B8]">
              Personalize how Sahi explains answers, speaks aloud, and looks on your screen.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="rounded-lg p-1.5 text-[#64748B] hover:bg-[#EDF1F7] hover:text-[#0F172A] dark:text-[#94A3B8] dark:hover:bg-[#1B2B4B] dark:hover:text-white cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-5 space-y-4">
          <label className="block text-xs font-semibold text-[#334155] dark:text-[#CBD5E1]">
            Your name (optional)
            <input
              type="text"
              value={preferences.displayName}
              onChange={(e) => onUpdate({ displayName: e.target.value })}
              placeholder="e.g., Kavi, Alex, Dr. Rao"
              className={fieldClass}
            />
          </label>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block text-xs font-semibold text-[#334155] dark:text-[#CBD5E1]">
              Education level
              <select
                value={preferences.role}
                onChange={(e) => onUpdate({ role: e.target.value as EducationRole })}
                className={fieldClass}
              >
                {ROLES.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="block text-xs font-semibold text-[#334155] dark:text-[#CBD5E1]">
              Default subject
              <select
                value={preferences.subject}
                onChange={(e) => onUpdate({ subject: e.target.value })}
                className={fieldClass}
              >
                {SUBJECTS.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <label className="block text-xs font-semibold text-[#334155] dark:text-[#CBD5E1]">
            Preferred language (text & voice)
            <select
              value={preferences.languageCode}
              onChange={(e) => onUpdate({ languageCode: e.target.value })}
              className={fieldClass}
            >
              {LANGUAGES.map((lang) => (
                <option key={lang.code} value={lang.code}>
                  {lang.nativeName === lang.name ? lang.name : `${lang.nativeName} (${lang.name})`}
                </option>
              ))}
            </select>
          </label>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block text-xs font-semibold text-[#334155] dark:text-[#CBD5E1]">
              Explanation depth
              <select
                value={preferences.depth}
                onChange={(e) => onUpdate({ depth: e.target.value as DepthLevel })}
                className={fieldClass}
              >
                <option value="foundations">Simple & Fastest</option>
                <option value="standard">Balanced & Clear (Fast)</option>
                <option value="deep">Deep & Detailed</option>
              </select>
            </label>

            <label className="block text-xs font-semibold text-[#334155] dark:text-[#CBD5E1]">
              Voice assistant style
              <select
                value={preferences.voice}
                onChange={(e) => onUpdate({ voice: e.target.value as VoiceId })}
                className={fieldClass}
              >
                {VOICE_OPTIONS.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.label} — {v.tone}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[#DFE4EE] pt-4 dark:border-[#1E2D4A]">
            <label className="flex items-center gap-2.5 text-sm text-[#334155] dark:text-[#CBD5E1] cursor-pointer">
              <input
                type="checkbox"
                checked={preferences.stepByStep}
                onChange={(e) => onUpdate({ stepByStep: e.target.checked })}
                className="h-4 w-4 rounded accent-[#2563EB]"
              />
              <span>Always explain step by step</span>
            </label>

            <div className="inline-flex items-center gap-1 rounded-lg border border-[#DFE4EE] bg-[#EDF1F7] p-1 dark:border-[#1E2D4A] dark:bg-[#0B1120]">
              <button
                type="button"
                onClick={() => onUpdate({ theme: 'light' })}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer transition-colors ${
                  preferences.theme === 'light'
                    ? 'bg-white text-[#0F172A] shadow-xs'
                    : 'text-[#64748B] hover:text-[#0F172A] dark:text-[#94A3B8]'
                }`}
              >
                <Sun className="h-3.5 w-3.5" /> Light
              </button>
              <button
                type="button"
                onClick={() => onUpdate({ theme: 'dark' })}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer transition-colors ${
                  preferences.theme === 'dark'
                    ? 'bg-[#1E2D4A] text-white shadow-xs'
                    : 'text-[#64748B] hover:text-[#0F172A] dark:text-[#94A3B8] dark:hover:text-white'
                }`}
              >
                <Moon className="h-3.5 w-3.5" /> Dark
              </button>
            </div>
          </div>
        </div>

        <div className="mt-6 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-[#1D4ED8] px-5 py-2 text-sm font-medium text-white hover:bg-[#1E40AF] transition-colors cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
