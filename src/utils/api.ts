import type {
  DepthLevel,
  EducationRole,
  SourceCitation,
  StudioResourceType,
  StructuredResource,
  StudyAttachment,
} from '../types';

export interface StreamCallbacks {
  onDelta: (chunk: string) => void;
  onSources?: (sources: SourceCitation[]) => void;
  onDone: () => void;
  onError: (message: string) => void;
}

export async function streamTutorAnswer(
  payload: {
    question: string;
    history: Array<{ role: 'user' | 'assistant'; text: string }>;
    role: EducationRole;
    subject: string;
    languageName: string;
    depth: DepthLevel;
    stepByStep: boolean;
    userName?: string;
    useSearch?: boolean;
    attachment?: Pick<StudyAttachment, 'name' | 'mimeType' | 'data' | 'textContent'>;
  },
  callbacks: StreamCallbacks,
  signal?: AbortSignal
): Promise<void> {
  const response = await fetch('/api/tutor/stream', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    signal,
  });

  if (!response.ok) {
    const errBody = await response.json().catch(() => null);
    throw new Error(errBody?.error || 'Could not reach Sahi right now. Please try again.');
  }

  if (!response.body) {
    throw new Error('Streaming response is not available in this browser.');
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let sawTerminalEvent = false;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    const parts = buffer.split('\n\n');
    buffer = parts.pop() ?? '';

    for (const part of parts) {
      const line = part
        .split('\n')
        .find((l) => l.startsWith('data:'));
      if (!line) continue;

      const jsonText = line.replace(/^data:\s*/, '').trim();
      if (!jsonText) continue;

      try {
        const event = JSON.parse(jsonText);
        if (event.type === 'delta' && typeof event.text === 'string') {
          callbacks.onDelta(event.text);
        } else if (event.type === 'sources' && Array.isArray(event.sources)) {
          callbacks.onSources?.(event.sources as SourceCitation[]);
        } else if (event.type === 'error') {
          sawTerminalEvent = true;
          callbacks.onError(event.message || 'An error occurred while generating the answer.');
        } else if (event.type === 'done') {
          sawTerminalEvent = true;
          callbacks.onDone();
        }
      } catch {
        // Ignore malformed partial SSE frames
      }
    }
  }

  if (!sawTerminalEvent) {
    callbacks.onDone();
  }
}

export async function runSmartSearch(payload: {
  query: string;
  role: EducationRole;
  subject: string;
  languageName: string;
  depth: DepthLevel;
}): Promise<{ answer: string; sources: SourceCitation[]; grounded?: boolean; note?: string }> {
  const response = await fetch('/api/search', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.error || 'Could not complete search right now.');
  }
  return {
    answer: data.answer as string,
    sources: Array.isArray(data.sources) ? (data.sources as SourceCitation[]) : [],
    grounded: typeof data.grounded === 'boolean' ? data.grounded : undefined,
    note: typeof data.note === 'string' ? data.note : undefined,
  };
}

export async function askTutorUnary(payload: {
  question: string;
  history?: Array<{ role: 'user' | 'assistant'; text: string }>;
  role: EducationRole;
  subject: string;
  languageName: string;
  depth: DepthLevel;
  stepByStep: boolean;
  responseMode?: 'voice' | 'text';
  userName?: string;
}): Promise<string> {
  const response = await fetch('/api/tutor/ask', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.error || 'Could not generate an answer.');
  }
  return data.answer as string;
}

export async function transcribeAudioBlob(payload: {
  audioBase64: string;
  mimeType: string;
  languageHint?: string;
}): Promise<string> {
  const response = await fetch('/api/audio/transcribe', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.error || 'Could not transcribe the audio recording.');
  }
  return data.transcript as string;
}

export async function synthesizeSpeech(payload: {
  text: string;
  languageCode: string;
  voice: string;
}): Promise<{ audioBase64: string; mimeType: string; audioUrl: string }> {
  const response = await fetch('/api/audio/tts', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.error || 'Could not generate spoken audio.');
  }
  const mimeType = data.mimeType || 'audio/wav';
  const audioUrl = `data:${mimeType};base64,${data.audioBase64}`;
  return { audioBase64: data.audioBase64, mimeType, audioUrl };
}

export async function generateStudioResource(payload: {
  type: StudioResourceType;
  topic: string;
  role: EducationRole;
  subject: string;
  languageName: string;
  difficulty: string;
  count: number;
  duration: number;
  notes?: string;
}): Promise<{ resource: StructuredResource }> {
  const response = await fetch('/api/studio/generate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.error || 'Could not generate the resource.');
  }
  return { resource: data.resource as StructuredResource };
}
