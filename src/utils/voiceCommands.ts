import type { AppView, StudioResourceType } from '../types';

export type VoiceCommandAction =
  | { kind: 'new_chat'; label: string }
  | { kind: 'navigate'; view: AppView; label: string; studioType?: StudioResourceType }
  | { kind: 'ask'; prompt: string; label: string }
  | { kind: 'search'; query: string; label: string }
  | { kind: 'open_settings'; label: string }
  | { kind: 'set_theme'; theme: 'light' | 'dark'; label: string }
  | { kind: 'stop_audio'; label: string }
  | { kind: 'read_last'; label: string };

/**
 * Parses natural spoken commands for Voice Browsing.
 * Examples:
 * - "Search for photosynthesis" -> search
 * - "Explain quantum entanglement" -> ask
 * - "Ask a question about Newton's laws" -> ask
 * - "Open library" / "Show saved notes" -> navigate library
 * - "Create a lesson plan" / "Generate a quiz" -> navigate studio
 * - "Voice mode" / "Open voice assistant" -> navigate voice
 * - "New chat" -> new_chat
 * - "Dark mode" / "Light mode" -> set_theme
 * - "Stop audio" / "Quiet" -> stop_audio
 */
export function parseVoiceCommand(rawInput: string): VoiceCommandAction {
  const cleaned = rawInput.trim().replace(/[.?!]+$/g, '');
  const lower = cleaned.toLowerCase();

  if (/^(stop|pause|mute|quiet)(\s+(audio|speaking|reading|voice))?$/.test(lower)) {
    return { kind: 'stop_audio', label: 'Stopping audio playback' };
  }

  if (/^(read|listen|speak)(\s+(the\s+)?(last\s+)?(answer|response|explanation))?$/.test(lower)) {
    return { kind: 'read_last', label: 'Reading the latest answer aloud' };
  }

  if (/\b(new chat|new session|start over|clear chat|start new conversation)\b/.test(lower)) {
    return { kind: 'new_chat', label: 'Starting a new chat' };
  }

  if (/\b(dark mode|dark theme|switch to dark|night mode)\b/.test(lower)) {
    return { kind: 'set_theme', theme: 'dark', label: 'Switching to dark theme' };
  }

  if (/\b(light mode|light theme|switch to light|day mode)\b/.test(lower)) {
    return { kind: 'set_theme', theme: 'light', label: 'Switching to light theme' };
  }

  if (/\b(open settings|user profile|my profile|settings|preferences)\b/.test(lower)) {
    return { kind: 'open_settings', label: 'Opening profile & settings' };
  }

  if (/\b(open library|show library|saved notes|my library|saved resources)\b/.test(lower)) {
    return { kind: 'navigate', view: 'library', label: 'Opening Saved Library' };
  }

  if (/\b(voice assistant|open voice|voice lab|voice mode|talk to sahi)\b/.test(lower)) {
    return { kind: 'navigate', view: 'voice', label: 'Opening Voice Assistant' };
  }

  if (/\b(lesson plan|create lesson|make a lesson)\b/.test(lower)) {
    return {
      kind: 'navigate',
      view: 'studio',
      studioType: 'lesson_plan',
      label: 'Opening Studio for a Lesson Plan',
    };
  }

  if (/\b(generate (a )?quiz|create (a )?quiz|make (a )?quiz|mcq|practice quiz)\b/.test(lower)) {
    return {
      kind: 'navigate',
      view: 'studio',
      studioType: 'quiz',
      label: 'Opening Studio for a Quiz',
    };
  }

  if (/\b(open studio|teaching studio|resource studio|create worksheet|exam paper)\b/.test(lower)) {
    return { kind: 'navigate', view: 'studio', label: 'Opening Teaching Studio' };
  }

  const searchMatch = cleaned.match(
    /^(?:search\s+(?:for\s+)?(?:information\s+(?:about|on)\s+)?|look\s+up\s+|find\s+(?:information\s+(?:about|on)\s+)?)(.+)$/i
  );
  if (searchMatch?.[1]?.trim()) {
    const query = searchMatch[1].trim();
    return { kind: 'search', query, label: `Searching for "${query}"` };
  }

  if (/^(smart search|open search|search)$/i.test(lower)) {
    return { kind: 'navigate', view: 'search', label: 'Opening Smart Search' };
  }

  const askPrefixMatch = cleaned.match(
    /^(?:ask\s+(?:a\s+question\s+(?:about\s+)?)?|explain\s+(?:this\s+topic\s*[:,-]?\s*)?)(.+)$/i
  );
  if (askPrefixMatch?.[1]?.trim()) {
    const topic = askPrefixMatch[1].trim();
    const prompt = /^explain\b/i.test(lower)
      ? `Explain ${topic} clearly, step by step, with practical examples.`
      : topic;
    return { kind: 'ask', prompt, label: `Asking Sahi about "${topic}"` };
  }

  // Natural fallback: treat any spoken phrase as a direct educational question
  return {
    kind: 'ask',
    prompt: cleaned,
    label: `Asking Sahi: "${cleaned.slice(0, 48)}${cleaned.length > 48 ? '…' : ''}"`,
  };
}
