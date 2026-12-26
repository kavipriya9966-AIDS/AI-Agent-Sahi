import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { Loader2, Mic, Square, X } from 'lucide-react';
import { transcribeAudioBlob } from '../utils/api';
import { getLanguageByCode } from '../utils/eduLogic';
import { blobToBase64, createSafeMediaRecorder } from '../utils/media';
import { parseVoiceCommand } from '../utils/voiceCommands';
import type { VoiceCommandAction } from '../utils/voiceCommands';

interface VoiceCommandModalProps {
  open: boolean;
  languageCode: string;
  onClose: () => void;
  onExecute: (action: VoiceCommandAction) => void;
}

const EXAMPLE_COMMANDS = [
  'Search for photosynthesis',
  'Explain Newton’s laws of motion',
  'Ask a question about Python loops',
  'Create a lesson plan',
  'Generate a quiz',
  'Open library',
  'New chat',
  'Switch to dark mode',
];

export function VoiceCommandModal({
  open,
  languageCode,
  onClose,
  onExecute,
}: VoiceCommandModalProps) {
  const [status, setStatus] = useState<'idle' | 'listening' | 'processing' | 'error'>('idle');
  const [message, setMessage] = useState<string>('Tap the microphone and say what you want to do.');
  const [manualCommand, setManualCommand] = useState('');
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  const lang = getLanguageByCode(languageCode);

  const stopTracks = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  };

  const cancelRecording = () => {
    if (recorderRef.current) {
      recorderRef.current.onstop = null;
      if (recorderRef.current.state !== 'inactive') {
        try {
          recorderRef.current.stop();
        } catch {
          // ignore
        }
      }
      recorderRef.current = null;
    }
    stopTracks();
  };

  useEffect(() => {
    if (!open) {
      cancelRecording();
      setStatus('idle');
      setMessage('Tap the microphone and say what you want to do.');
      setManualCommand('');
      return;
    }
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => {
      window.removeEventListener('keydown', handleKey);
      cancelRecording();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, onClose]);

  if (!open) return null;

  const runCommandText = (text: string) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    const action = parseVoiceCommand(trimmed);
    onExecute(action);
    onClose();
  };

  const handleToggleMic = async () => {
    if (status === 'listening') {
      recorderRef.current?.stop();
      return;
    }

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setStatus('error');
      setMessage('Microphone is unavailable in this browser. Tap a command below or type one.');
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
        const blob = new Blob(chunksRef.current, { type: mimeType });
        if (blob.size < 256) {
          setStatus('error');
          setMessage('That recording was very short. Try speaking a little longer.');
          return;
        }
        setStatus('processing');
        setMessage('Understanding your command…');
        try {
          const base64 = await blobToBase64(blob);
          const transcript = await transcribeAudioBlob({
            audioBase64: base64,
            mimeType,
            languageHint: lang.name,
          });
          runCommandText(transcript);
        } catch (err) {
          setStatus('error');
          setMessage(err instanceof Error ? err.message : 'Could not recognize your command.');
        }
      };

      recorderRef.current = recorder;
      recorder.start();
      setStatus('listening');
      setMessage(`Listening in ${lang.name}… tap Stop when done.`);
    } catch {
      stopTracks();
      setStatus('error');
      setMessage('Microphone access was blocked. Allow microphone permission or choose a command below.');
    }
  };

  const handleManualSubmit = (e: FormEvent) => {
    e.preventDefault();
    runCommandText(manualCommand);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="voice-browse-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl border border-white/10 bg-[#0B1325] p-6 text-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="voice-browse-title" className="font-display text-2xl font-semibold">
              Voice Commands
            </h2>
            <p className="mt-1 text-xs text-slate-300">
              Navigate Sahi hands-free by speaking naturally.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close voice commands"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="my-6 flex flex-col items-center text-center">
          <button
            type="button"
            onClick={handleToggleMic}
            disabled={status === 'processing'}
            aria-label={status === 'listening' ? 'Stop listening' : 'Start voice command'}
            className={`flex h-20 w-20 items-center justify-center rounded-full shadow-lg transition-all cursor-pointer disabled:opacity-60 ${
              status === 'listening'
                ? 'bg-[#DC2626] hover:bg-[#B91C1C] ring-8 ring-red-500/20'
                : 'bg-gradient-to-br from-[#2563EB] to-[#0EA5E9] hover:from-[#1D4ED8] hover:to-[#0284C7] ring-8 ring-blue-500/20'
            }`}
          >
            {status === 'processing' ? (
              <Loader2 className="h-8 w-8 animate-spin" />
            ) : status === 'listening' ? (
              <Square className="h-7 w-7 fill-current" />
            ) : (
              <Mic className="h-8 w-8" />
            )}
          </button>
          <p
            role="status"
            className={`mt-4 text-sm ${
              status === 'error' ? 'text-[#FCA5A5]' : 'text-slate-200'
            }`}
          >
            {message}
          </p>
        </div>

        <form onSubmit={handleManualSubmit} className="mb-4 flex gap-2">
          <label htmlFor="manual-voice-cmd" className="sr-only">
            Or type a command
          </label>
          <input
            id="manual-voice-cmd"
            type="text"
            value={manualCommand}
            onChange={(e) => setManualCommand(e.target.value)}
            placeholder="Or type a command…"
            className="flex-1 rounded-lg border border-white/15 bg-[#0F1B33] px-3 py-2 text-sm text-white placeholder:text-slate-400 focus:border-[#60A5FA]"
          />
          <button
            type="submit"
            disabled={!manualCommand.trim()}
            className="rounded-lg bg-white/10 px-3.5 py-2 text-xs font-medium text-white hover:bg-white/20 disabled:opacity-40 cursor-pointer"
          >
            Run
          </button>
        </form>

        <div className="border-t border-white/10 pt-4">
          <p className="mb-2.5 text-xs font-medium text-slate-400">Try saying:</p>
          <div className="flex flex-wrap gap-2">
            {EXAMPLE_COMMANDS.map((cmd) => (
              <button
                key={cmd}
                type="button"
                onClick={() => runCommandText(cmd)}
                className="rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-xs text-slate-200 hover:bg-white/15 hover:text-white transition-colors cursor-pointer"
              >
                “{cmd}”
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
