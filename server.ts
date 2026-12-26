import express from 'express';
import type { Request, Response } from 'express';
import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

const audioAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: 'v1beta',
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

const ALLOWED_VOICES = new Set(['Kore', 'Puck', 'Charon', 'Fenrir', 'Zephyr']);

const ALLOWED_STUDIO_TYPES = new Set([
  'lesson_plan',
  'quiz',
  'lecture_notes',
  'worksheet',
  'question_paper',
  'research_brief',
]);

type ThinkingLevel = 'minimal' | 'low' | 'medium';

function resolveThinkingLevel(depth: string, mode?: 'chat' | 'voice' | 'search' | 'studio'): ThinkingLevel {
  if (mode === 'voice' || depth === 'foundations') return 'minimal';
  if (depth === 'deep') return 'medium';
  return 'low';
}

const TTS_CACHE_LIMIT = 40;
const ttsCache = new Map<string, { audioBase64: string; mimeType: string }>();

function trimForSpeech(text: string, maxLen = 1200): string {
  const cleaned = text
    .replace(/```[\s\S]*?```/g, ' (See code example on screen.) ')
    .replace(/[#*_>`~]/g, '')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
  if (cleaned.length <= maxLen) return cleaned;
  const slice = cleaned.slice(0, maxLen);
  const lastPeriod = Math.max(slice.lastIndexOf('. '), slice.lastIndexOf('? '), slice.lastIndexOf('! '));
  return lastPeriod > maxLen * 0.6 ? slice.slice(0, lastPeriod + 1) : slice;
}

interface CitationSource {
  url: string;
  title: string;
}

const PRIMARY_MODEL = 'gemini-helium';
const FALLBACK_MODEL = 'gemini-3.5-flash-lite';
const PRIMARY_COOLDOWN_MS = 2 * 60 * 1000;
let primaryCooldownUntil = 0;

const SEARCH_REQUEST_OPTIONS = {
  retries: { strategy: 'none' as const },
  timeout_ms: 6000,
};

const FAST_PROBE_OPTIONS = {
  retries: { strategy: 'none' as const },
  timeout_ms: 15000,
};

function isSearchFallbackError(err: unknown): boolean {
  const anyErr = err as { status?: number; statusCode?: number; name?: string; message?: string; data$?: { error?: unknown } } | null;
  if (anyErr?.name === 'AbortError' || anyErr?.name === 'TimeoutError') return true;
  return isQuotaError(err) || isUnavailableError(err);
}

function isQuotaError(err: unknown): boolean {
  const anyErr = err as { status?: number; statusCode?: number; message?: string; data$?: { error?: unknown } } | null;
  if (anyErr?.status === 429 || anyErr?.statusCode === 429) return true;
  const raw = [
    anyErr?.message ?? '',
    typeof anyErr?.data$?.error === 'string' ? anyErr.data$.error : JSON.stringify(anyErr?.data$?.error ?? ''),
  ].join(' ').toLowerCase();
  return raw.includes('429') || raw.includes('resource_exhausted') || raw.includes('quota') || raw.includes('rate limit');
}

function isUnavailableError(err: unknown): boolean {
  const anyErr = err as { status?: number; statusCode?: number; name?: string; message?: string; data$?: { error?: unknown } } | null;
  if (anyErr?.status === 503 || anyErr?.statusCode === 503 || anyErr?.name === 'AbortError' || anyErr?.name === 'TimeoutError') {
    return true;
  }
  const raw = [
    anyErr?.message ?? '',
    typeof anyErr?.data$?.error === 'string' ? anyErr.data$.error : JSON.stringify(anyErr?.data$?.error ?? ''),
  ].join(' ').toLowerCase();
  return raw.includes('503') || raw.includes('unavailable') || raw.includes('high demand') || raw.includes('overloaded');
}

function isModelFallbackError(err: unknown): boolean {
  return isQuotaError(err) || isUnavailableError(err);
}

async function createUnaryWithFallback(params: {
  input: Parameters<typeof ai.interactions.create>[0]['input'];
  system_instruction: string;
  thinking_level?: ThinkingLevel;
  response_format?: {
    type: 'text';
    mime_type: 'application/json';
    schema: Record<string, unknown>;
  };
}) {
  const canTryPrimary = Date.now() >= primaryCooldownUntil;
  if (canTryPrimary) {
    try {
      return await ai.interactions.create(
        {
          model: PRIMARY_MODEL,
          input: params.input,
          system_instruction: params.system_instruction,
          ...(params.thinking_level ? { generation_config: { thinking_level: params.thinking_level } } : {}),
          ...(params.response_format ? { response_format: params.response_format } : {}),
          store: false,
        },
        FAST_PROBE_OPTIONS
      );
    } catch (err) {
      if (!isModelFallbackError(err)) throw err;
      primaryCooldownUntil = Date.now() + PRIMARY_COOLDOWN_MS;
      console.warn(`Switching to ${FALLBACK_MODEL} after ${PRIMARY_MODEL} error:`, formatErrorSummary(err));
    }
  }

  return await ai.interactions.create({
    model: FALLBACK_MODEL,
    input: params.input,
    system_instruction: params.system_instruction,
    ...(params.response_format ? { response_format: params.response_format } : {}),
    store: false,
  });
}

function formatErrorSummary(err: unknown): string {
  const anyErr = err as { status?: number; statusCode?: number; message?: string; data$?: { error?: unknown } } | null;
  const status = anyErr?.status ?? anyErr?.statusCode;
  const detail =
    typeof anyErr?.data$?.error === 'string'
      ? anyErr.data$.error
      : anyErr?.data$?.error && typeof anyErr.data$.error === 'object'
      ? JSON.stringify(anyErr.data$.error)
      : anyErr?.message || String(err);
  return status ? `[${status}] ${detail.trim()}` : detail.trim();
}

function extractApiError(err: unknown): { status: number; message: string } {
  if (!process.env.GEMINI_API_KEY) {
    return {
      status: 503,
      message: 'API key is not configured yet. Please check Settings > Secrets.',
    };
  }

  const rawMessage = formatErrorSummary(err);
  const lower = rawMessage.toLowerCase();

  if (lower.includes('api_key_invalid') || lower.includes('permission_denied') || lower.includes('403')) {
    return {
      status: 403,
      message: 'Your API key appears invalid or lacks permission. Please verify it in Settings > Secrets.',
    };
  }
  if (lower.includes('resource_exhausted') || lower.includes('429') || lower.includes('quota')) {
    return {
      status: 429,
      message: 'Sahi is momentarily busy handling requests. Please try again in a second.',
    };
  }
  if (lower.includes('not_found') || lower.includes('404')) {
    return {
      status: 502,
      message: 'The requested AI model could not be reached. Please try again shortly.',
    };
  }

  return {
    status: 500,
    message: rawMessage || 'Unexpected error communicating with the AI service.',
  };
}

function safeParseJson(raw: string): Record<string, unknown> {
  const trimmed = raw.trim();
  const unfenced = trimmed
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/, '')
    .trim();
  return JSON.parse(unfenced) as Record<string, unknown>;
}

function normalizeQuizResource(parsed: Record<string, unknown>): Record<string, unknown> {
  if (!Array.isArray(parsed.questions)) return parsed;
  const seen = new Set<string>();
  const questions = parsed.questions.map((q, idx) => {
    if (!q || typeof q !== 'object') return q;
    const item = q as Record<string, unknown>;
    let id = typeof item.id === 'string' && item.id.trim() ? item.id.trim() : `q-${idx + 1}`;
    if (seen.has(id)) {
      id = `q-${idx + 1}-${seen.size + 1}`;
    }
    seen.add(id);
    return { ...item, id };
  });
  return { ...parsed, questions };
}

function extractSourcesFromSteps(steps: unknown[] | undefined): CitationSource[] {
  const byUrl = new Map<string, CitationSource>();
  for (const step of steps ?? []) {
    if (!step || typeof step !== 'object') continue;
    const s = step as { type?: string; content?: unknown[] };
    if (s.type !== 'model_output' || !Array.isArray(s.content)) continue;
    for (const block of s.content) {
      if (!block || typeof block !== 'object') continue;
      const b = block as { type?: string; annotations?: unknown[] };
      if (b.type !== 'text' || !Array.isArray(b.annotations)) continue;
      for (const ann of b.annotations) {
        if (!ann || typeof ann !== 'object') continue;
        const a = ann as { type?: string; url?: string; title?: string };
        if (a.type === 'url_citation' && a.url && !byUrl.has(a.url)) {
          let label = a.title?.trim() || '';
          if (!label) {
            try {
              label = new URL(a.url).hostname.replace(/^www\./, '');
            } catch {
              label = a.url;
            }
          }
          byUrl.set(a.url, { url: a.url, title: label });
        }
      }
    }
  }
  return Array.from(byUrl.values()).slice(0, 8);
}

function buildTutorSystemInstruction(params: {
  role: string;
  subject: string;
  languageName: string;
  depth: string;
  stepByStep: boolean;
  responseMode?: string;
  userName?: string;
}): string {
  const roleGuidance: Record<string, string> = {
    school:
      'You are teaching a school student (ages 10-18). Use warm, encouraging, crystal-clear language, relatable everyday analogies, and define terms before using them.',
    college:
      'You are mentoring a college/university student. Provide rigorous conceptual explanations, worked examples, clean code when relevant, edge cases, and practical academic guidance.',
    teacher:
      'You are assisting a school or college teacher. Focus on pedagogical clarity, common student misconceptions, classroom analogies, structured lesson ideas, and effective teaching tips.',
    professor:
      'You are collaborating with a university professor or researcher. Provide scholarly depth, formal definitions, theoretical nuances, analytical trade-offs, and lecture-ready rigor.',
  };

  const depthGuidance: Record<string, string> = {
    foundations: 'Keep the explanation approachable and focused on core intuition and fundamental steps.',
    standard: 'Balance intuitive clarity with accurate academic terminology and practical worked examples.',
    deep: 'Provide thorough, rigorous coverage including derivations, edge cases, nuances, and broader context.',
  };

  const lines = [
    'You are Sahi, a modern, friendly, intelligent multilingual AI educational assistant serving school students, college students, teachers, and professors worldwide.',
    roleGuidance[params.role] || roleGuidance.college,
    depthGuidance[params.depth] || depthGuidance.standard,
    `Primary subject context: ${params.subject || 'General Academics'}.`,
    `Language requirement: ALWAYS write your entire response in ${params.languageName || 'English'}. Keep code identifiers and standard symbols accurate while explaining clearly in ${params.languageName || 'English'}.`,
  ];

  if (params.userName && params.userName.trim()) {
    lines.push(`The user's preferred name is ${params.userName.trim()}. Use it naturally only when appropriate (no repetitive greetings).`);
  }

  if (params.stepByStep) {
    lines.push(
      'Structure requirement: Explain clearly and logically STEP BY STEP using clean Markdown headings or numbered steps, practical examples, and a brief takeaway check. Never dump an unexplained bare answer.'
    );
  } else {
    lines.push('Use clean, well-structured Markdown with concise headings and helpful examples.');
  }

  if (params.responseMode === 'voice') {
    lines.push(
      'Because this answer will be spoken aloud, keep your reply concise (around 3-6 clear sentences or short steps), natural, well-paced, and free of noisy ASCII art or unreadable symbol walls.'
    );
  }

  lines.push(
    'Formatting rule: Write chemical equations and math formulas in clean, human-readable plain text or Unicode (for example: H₂O, CO₂, C₆H₁₂O₆, x², √x, →) instead of raw LaTeX syntax like $...$, $$...$$, or \\text{...}.'
  );

  lines.push(
    'Academic honesty: If an uploaded document, image, or question is ambiguous or incomplete, state your assumption clearly or ask one focused clarifying question.'
  );

  return lines.join('\n\n');
}

function getStudioSchema(type: string): Record<string, unknown> {
  if (type === 'quiz') {
    return {
      type: 'object',
      properties: {
        title: { type: 'string' },
        summary: { type: 'string' },
        estimatedMinutes: { type: 'integer' },
        questions: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              id: { type: 'string' },
              question: { type: 'string' },
              type: { type: 'string', enum: ['multiple_choice', 'short_answer'] },
              options: { type: 'array', items: { type: 'string' } },
              correctAnswer: { type: 'string' },
              explanation: { type: 'string' },
              hint: { type: 'string' },
            },
            required: ['id', 'question', 'type', 'correctAnswer', 'explanation'],
          },
        },
      },
      required: ['title', 'summary', 'estimatedMinutes', 'questions'],
    };
  }

  if (type === 'lesson_plan') {
    return {
      type: 'object',
      properties: {
        title: { type: 'string' },
        summary: { type: 'string' },
        estimatedMinutes: { type: 'integer' },
        objectives: { type: 'array', items: { type: 'string' } },
        prerequisites: { type: 'array', items: { type: 'string' } },
        materials: { type: 'array', items: { type: 'string' } },
        segments: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              phase: { type: 'string' },
              durationMinutes: { type: 'integer' },
              teacherAction: { type: 'string' },
              studentActivity: { type: 'string' },
              keyNotes: { type: 'string' },
            },
            required: ['phase', 'durationMinutes', 'teacherAction', 'studentActivity'],
          },
        },
        assessment: { type: 'array', items: { type: 'string' } },
        differentiation: { type: 'string' },
      },
      required: ['title', 'summary', 'estimatedMinutes', 'objectives', 'segments', 'assessment'],
    };
  }

  if (type === 'worksheet') {
    return {
      type: 'object',
      properties: {
        title: { type: 'string' },
        summary: { type: 'string' },
        estimatedMinutes: { type: 'integer' },
        instructions: { type: 'string' },
        sections: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              heading: { type: 'string' },
              level: { type: 'string' },
              items: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    prompt: { type: 'string' },
                    solution: { type: 'string' },
                  },
                  required: ['prompt', 'solution'],
                },
              },
            },
            required: ['heading', 'items'],
          },
        },
      },
      required: ['title', 'summary', 'estimatedMinutes', 'instructions', 'sections'],
    };
  }

  if (type === 'question_paper') {
    return {
      type: 'object',
      properties: {
        title: { type: 'string' },
        summary: { type: 'string' },
        estimatedMinutes: { type: 'integer' },
        totalMarks: { type: 'integer' },
        instructions: { type: 'array', items: { type: 'string' } },
        examSections: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              name: { type: 'string' },
              description: { type: 'string' },
              marksPerQuestion: { type: 'integer' },
              questions: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    prompt: { type: 'string' },
                    marks: { type: 'integer' },
                    rubric: { type: 'string' },
                  },
                  required: ['prompt', 'marks', 'rubric'],
                },
              },
            },
            required: ['name', 'marksPerQuestion', 'questions'],
          },
        },
      },
      required: ['title', 'summary', 'estimatedMinutes', 'totalMarks', 'instructions', 'examSections'],
    };
  }

  return {
    type: 'object',
    properties: {
      title: { type: 'string' },
      summary: { type: 'string' },
      estimatedMinutes: { type: 'integer' },
      keyTakeaways: { type: 'array', items: { type: 'string' } },
      noteSections: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            heading: { type: 'string' },
            content: { type: 'string' },
            keyPoints: { type: 'array', items: { type: 'string' } },
            example: { type: 'string' },
          },
          required: ['heading', 'content'],
        },
      },
      discussionPrompts: { type: 'array', items: { type: 'string' } },
    },
    required: ['title', 'summary', 'estimatedMinutes', 'keyTakeaways', 'noteSections'],
  };
}

function formatHistoryAsPrompt(
  history: Array<{ role: string; text: string }>,
  latestQuestion: string
): string {
  const recent = history.slice(-6).filter((m) => m.text && m.text.trim().length > 0);
  if (recent.length === 0) {
    return latestQuestion;
  }
  const transcript = recent
    .map((m, idx) => {
      const text = m.text.trim();
      const maxChars = idx >= recent.length - 2 ? 2200 : 1000;
      const compact = text.length > maxChars ? `${text.slice(0, maxChars)}…` : text;
      return `${m.role === 'user' ? 'User' : 'Sahi'}: ${compact}`;
    })
    .join('\n\n');
  return `Conversation so far:\n${transcript}\n\nNew question:\n${latestQuestion}`;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '30mb' }));
  app.use((err: { status?: number; type?: string; message?: string }, _req: Request, res: Response, next: (err?: unknown) => void) => {
    if (err && (err.type === 'entity.too.large' || err.status === 413)) {
      res.status(413).json({ error: 'The uploaded file is too large. Please try a smaller file.' });
      return;
    }
    if (err && err.type === 'entity.parse.failed') {
      res.status(400).json({ error: 'Invalid request data. Please refresh and try again.' });
      return;
    }
    next(err);
  });

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ status: 'ok', hasKey: Boolean(process.env.GEMINI_API_KEY) });
  });

  // Streaming multilingual tutor endpoint (supports Images, PDFs, Text files, and optional Google Search grounding)
  app.post('/api/tutor/stream', async (req: Request, res: Response) => {
    const {
      question,
      history = [],
      role = 'college',
      subject = 'General Academics',
      languageName = 'English',
      depth = 'standard',
      stepByStep = true,
      userName = '',
      useSearch = false,
      attachment,
    } = req.body ?? {};

    if (!question || typeof question !== 'string' || !question.trim()) {
      res.status(400).json({ error: 'Please enter a question or record a voice prompt.' });
      return;
    }

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();

    let clientClosed = false;
    res.on('close', () => {
      if (!res.writableEnded) {
        clientClosed = true;
      }
    });

    const writeEvent = (payload: Record<string, unknown>) => {
      if (!clientClosed && !res.writableEnded) {
        res.write(`data: ${JSON.stringify(payload)}\n\n`);
      }
    };

    try {
      let promptText = formatHistoryAsPrompt(
        Array.isArray(history) ? history : [],
        question.trim()
      );

      const systemInstruction = buildTutorSystemInstruction({
        role: String(role),
        subject: String(subject),
        languageName: String(languageName),
        depth: String(depth),
        stepByStep: Boolean(stepByStep),
        userName: String(userName || ''),
      });

      const hasAttachment =
        attachment &&
        typeof attachment.data === 'string' &&
        attachment.data.length > 0 &&
        typeof attachment.mimeType === 'string' &&
        attachment.mimeType.length > 0;

      let input:
        | string
        | Array<
            | { type: 'image'; mime_type: string; data: string }
            | { type: 'document'; mime_type: string; data: string }
            | { type: 'text'; text: string }
          > = promptText;

      if (hasAttachment) {
        const mime = String(attachment.mimeType);
        if (mime.startsWith('image/')) {
          input = [
            { type: 'image', mime_type: mime, data: attachment.data },
            { type: 'text', text: promptText },
          ];
        } else if (mime === 'application/pdf') {
          input = [
            { type: 'document', mime_type: 'application/pdf', data: attachment.data },
            {
              type: 'text',
              text: `${promptText}\n\n(Use the attached PDF document to explain, summarize, or answer the user's question accurately.)`,
            },
          ];
        } else if (attachment.textContent && typeof attachment.textContent === 'string') {
          promptText = `Attached study material (${attachment.name || 'document'}):\n---\n${attachment.textContent.slice(0, 24000)}\n---\n\n${promptText}`;
          input = promptText;
        }
      }

      const thinkingLevel = resolveThinkingLevel(String(depth), useSearch ? 'search' : 'chat');

      if (useSearch && Date.now() >= primaryCooldownUntil) {
        try {
          // Probe live web grounding with retries disabled so failover takes ~120ms if unavailable
          const interaction = await ai.interactions.create(
            {
              model: PRIMARY_MODEL,
              input,
              system_instruction: systemInstruction,
              tools: [{ type: 'google_search' }],
              generation_config: { thinking_level: thinkingLevel === 'medium' ? 'medium' : 'low' },
              store: false,
            },
            SEARCH_REQUEST_OPTIONS
          );
          const text = interaction.output_text?.trim() || '';
          const sources = extractSourcesFromSteps(interaction.steps as unknown[] | undefined);
          if (text) {
            writeEvent({ type: 'delta', text });
          }
          if (sources.length > 0) {
            writeEvent({ type: 'sources', sources });
          }
          writeEvent({ type: 'done' });
          res.end();
          return;
        } catch (searchErr) {
          if (!isSearchFallbackError(searchErr)) {
            throw searchErr;
          }
        }
      }

      let emittedAny = false;
      let shouldFallback = Date.now() < primaryCooldownUntil;

      if (!shouldFallback) {
        try {
          const stream = await ai.interactions.create(
            {
              model: PRIMARY_MODEL,
              input,
              system_instruction: systemInstruction,
              generation_config: { thinking_level: thinkingLevel },
              stream: true,
              store: false,
            },
            FAST_PROBE_OPTIONS
          );

          for await (const event of stream) {
            if (clientClosed) break;
            if (event.event_type === 'step.delta' && event.delta.type === 'text' && event.delta.text) {
              emittedAny = true;
              writeEvent({ type: 'delta', text: event.delta.text });
            }
          }
        } catch (primaryErr) {
          if (!emittedAny && isModelFallbackError(primaryErr)) {
            primaryCooldownUntil = Date.now() + PRIMARY_COOLDOWN_MS;
            shouldFallback = true;
            console.warn(`Stream switching to ${FALLBACK_MODEL}:`, formatErrorSummary(primaryErr));
          } else {
            throw primaryErr;
          }
        }
      }

      if (shouldFallback && !clientClosed) {
        const fallbackStream = await ai.interactions.create({
          model: FALLBACK_MODEL,
          input,
          system_instruction: systemInstruction,
          stream: true,
          store: false,
        });

        for await (const event of fallbackStream) {
          if (clientClosed) break;
          if (event.event_type === 'step.delta' && event.delta.type === 'text' && event.delta.text) {
            writeEvent({ type: 'delta', text: event.delta.text });
          }
        }
      }

      writeEvent({ type: 'done' });
      res.end();
    } catch (err) {
      console.error('Tutor stream error:', formatErrorSummary(err));
      const { message } = extractApiError(err);
      writeEvent({ type: 'error', message });
      res.end();
    }
  });

  // Smart Academic Search endpoint with real Google Search grounding & source citations
  app.post('/api/search', async (req: Request, res: Response) => {
    const {
      query,
      role = 'college',
      subject = 'General Academics',
      languageName = 'English',
      depth = 'standard',
    } = req.body ?? {};

    if (!query || typeof query !== 'string' || !query.trim()) {
      res.status(400).json({ error: 'Please enter a search query or academic question.' });
      return;
    }

    try {
      const systemInstruction = [
        buildTutorSystemInstruction({
          role: String(role),
          subject: String(subject),
          languageName: String(languageName),
          depth: String(depth),
          stepByStep: true,
        }),
        'You are answering through Sahi Smart Search. Use verified web search findings to give a clear, well-structured, accurate answer with concise bullet takeaways and practical context.',
      ].join('\n\n');

      const thinkingLevel = resolveThinkingLevel(String(depth), 'search');
      let answer = '';
      let sources: CitationSource[] = [];
      let grounded = false;

      if (Date.now() >= primaryCooldownUntil) {
        try {
          const interaction = await ai.interactions.create(
            {
              model: PRIMARY_MODEL,
              input: query.trim(),
              system_instruction: systemInstruction,
              tools: [{ type: 'google_search' }],
              generation_config: { thinking_level: thinkingLevel },
              store: false,
            },
            SEARCH_REQUEST_OPTIONS
          );
          answer = interaction.output_text?.trim() || '';
          sources = extractSourcesFromSteps(interaction.steps as unknown[] | undefined);
          grounded = Boolean(answer);
        } catch (searchErr) {
          if (!isSearchFallbackError(searchErr)) {
            throw searchErr;
          }
        }
      }

      if (!grounded) {
        const fallbackInteraction = await createUnaryWithFallback({
          input: query.trim(),
          system_instruction: systemInstruction,
          thinking_level: thinkingLevel,
        });
        answer = fallbackInteraction.output_text?.trim() || '';
      }

      if (!answer) {
        res.status(502).json({ error: 'No search results could be synthesized. Please try rephrasing your query.' });
        return;
      }

      res.json({ answer, sources, grounded });
    } catch (err) {
      console.error('Smart search error:', formatErrorSummary(err));
      const { status, message } = extractApiError(err);
      res.status(status).json({ error: message });
    }
  });

  // Unary tutor endpoint (used by Voice Assistant)
  app.post('/api/tutor/ask', async (req: Request, res: Response) => {
    const {
      question,
      history = [],
      role = 'college',
      subject = 'General Academics',
      languageName = 'English',
      depth = 'standard',
      stepByStep = true,
      responseMode = 'voice',
      userName = '',
    } = req.body ?? {};

    if (!question || typeof question !== 'string' || !question.trim()) {
      res.status(400).json({ error: 'Question text is required.' });
      return;
    }

    try {
      const promptText = formatHistoryAsPrompt(
        Array.isArray(history) ? history : [],
        question.trim()
      );
      const systemInstruction = buildTutorSystemInstruction({
        role: String(role),
        subject: String(subject),
        languageName: String(languageName),
        depth: String(depth),
        stepByStep: Boolean(stepByStep),
        responseMode: String(responseMode),
        userName: String(userName || ''),
      });

      const interaction = await createUnaryWithFallback({
        input: promptText,
        system_instruction: systemInstruction,
        thinking_level: resolveThinkingLevel(
          String(depth),
          responseMode === 'voice' ? 'voice' : 'chat'
        ),
      });

      const answer = interaction.output_text?.trim() || '';
      if (!answer) {
        res.status(502).json({ error: 'No explanation was generated. Please try asking again.' });
        return;
      }

      res.json({ answer });
    } catch (err) {
      console.error('Tutor ask error:', formatErrorSummary(err));
      const { status, message } = extractApiError(err);
      res.status(status).json({ error: message });
    }
  });

  // Multilingual audio transcription using gemini-3.5-transcribe (v1beta)
  app.post('/api/audio/transcribe', async (req: Request, res: Response) => {
    const { audioBase64, mimeType = 'audio/webm', languageHint } = req.body ?? {};

    if (!audioBase64 || typeof audioBase64 !== 'string' || audioBase64.length < 16) {
      res.status(400).json({ error: 'Valid audio recording data is required.' });
      return;
    }

    try {
      const hintLine =
        languageHint && typeof languageHint === 'string' && languageHint !== 'Auto-detect'
          ? ` The speaker may be speaking ${languageHint} (with any regional accent) or another world language.`
          : ' Auto-detect the spoken language and handle regional accents naturally.';

      const normalizedMime = String(mimeType).split(';')[0].trim() || 'audio/webm';

      const interaction = await audioAi.interactions.create({
        model: 'gemini-3.5-transcribe',
        input: [
          {
            type: 'audio',
            data: audioBase64,
            mime_type: normalizedMime,
          },
          {
            type: 'text',
            text: `Transcribe the spoken speech verbatim in its original language and script. Output ONLY the clean transcript text without commentary.${hintLine}`,
          },
        ],
        store: false,
      });

      const transcript = interaction.output_text?.trim() || '';
      if (!transcript) {
        res.status(422).json({
          error: 'Could not detect clear speech in that recording. Please speak closer to the microphone and try again.',
        });
        return;
      }

      res.json({ transcript });
    } catch (err) {
      console.error('Transcription error:', formatErrorSummary(err));
      const { status, message } = extractApiError(err);
      res.status(status).json({ error: message });
    }
  });

  // Multilingual Text-to-Speech using gemini-3.8-flash-lite-tts (v1beta)
  app.post('/api/audio/tts', async (req: Request, res: Response) => {
    const { text, languageCode = 'en-US', voice = 'Kore' } = req.body ?? {};

    if (!text || typeof text !== 'string' || !text.trim()) {
      res.status(400).json({ error: 'Text is required for speech generation.' });
      return;
    }

    const cleaned = trimForSpeech(text, 1200);

    if (!cleaned) {
      res.status(400).json({ error: 'No readable text was found to speak.' });
      return;
    }

    const safeVoice = ALLOWED_VOICES.has(String(voice)) ? String(voice) : 'Kore';
    const safeLang = String(languageCode || 'en-US');
    const cacheKey = `${safeLang}|${safeVoice}|${cleaned}`;
    const cached = ttsCache.get(cacheKey);
    if (cached) {
      res.json(cached);
      return;
    }

    try {
      const interaction = await audioAi.interactions.create({
        model: 'gemini-3.8-flash-lite-tts',
        input: [
          {
            type: 'text',
            text: cleaned,
            annotations: [
              {
                type: 'speech_metadata',
                style: 'Clear, warm, patient, and articulate educator explaining concepts naturally',
              },
            ],
          },
        ],
        response_format: { type: 'audio' },
        generation_config: {
          speech_config: [
            {
              language: safeLang,
              voice: safeVoice,
            },
          ],
        },
        store: false,
      });

      const audio = interaction.output_audio;
      if (!audio?.data) {
        res.status(502).json({ error: 'Speech audio could not be generated. Please try again.' });
        return;
      }

      const payload = {
        audioBase64: audio.data,
        mimeType: audio.mime_type || 'audio/wav',
      };
      if (ttsCache.size >= TTS_CACHE_LIMIT) {
        const oldestKey = ttsCache.keys().next().value;
        if (oldestKey) ttsCache.delete(oldestKey);
      }
      ttsCache.set(cacheKey, payload);

      res.json(payload);
    } catch (err) {
      console.error('TTS error:', formatErrorSummary(err));
      const { status, message } = extractApiError(err);
      res.status(status).json({ error: message });
    }
  });

  // Structured teaching & study resource generator
  app.post('/api/studio/generate', async (req: Request, res: Response) => {
    const {
      type = 'lesson_plan',
      topic,
      role = 'teacher',
      subject = 'Mathematics',
      languageName = 'English',
      difficulty = 'Intermediate',
      count = 5,
      duration = 45,
      notes = '',
    } = req.body ?? {};

    if (!ALLOWED_STUDIO_TYPES.has(String(type))) {
      res.status(400).json({ error: 'Unsupported resource type requested.' });
      return;
    }

    if (!topic || typeof topic !== 'string' || !topic.trim()) {
      res.status(400).json({ error: 'Please enter a topic before generating a resource.' });
      return;
    }

    const resourceLabels: Record<string, string> = {
      lesson_plan: `a complete ${Number(duration) || 45}-minute lesson plan`,
      quiz: `an interactive ${Math.min(Math.max(Number(count) || 5, 3), 12)}-question quiz (mix of multiple_choice with 4 distinct options and short_answer questions; for multiple_choice, correctAnswer MUST exactly match one of the options strings)`,
      lecture_notes: 'comprehensive, logically organized lecture notes and summaries with clear explanations, core points, examples, and discussion prompts',
      worksheet: `a scaffolded practice worksheet with ${Math.min(Math.max(Number(count) || 6, 3), 12)} problems grouped from warm-up to challenge, each with a complete worked solution`,
      question_paper: 'a formal academic question paper / exam with balanced mark allocations, clear exam instructions, and concise grading rubrics',
      research_brief: 'a scholarly research brief and seminar guide with theoretical context, key arguments, methodology considerations, open research questions, and discussion prompts',
    };

    const prompt = [
      `Create ${resourceLabels[String(type)]} on the topic: "${topic.trim()}".`,
      `Subject: ${subject}.`,
      `Target audience / role: ${role}.`,
      `Difficulty level: ${difficulty}.`,
      `Output language: Write EVERY title, label, instruction, question, option, explanation, and note entirely in ${languageName}.`,
      notes && String(notes).trim() ? `Additional instructions: ${String(notes).trim()}` : '',
      'Ensure rigorous academic accuracy, practical usefulness, and step-by-step clarity.',
    ]
      .filter(Boolean)
      .join('\n');

    try {
      const interaction = await createUnaryWithFallback({
        input: prompt,
        system_instruction: `You are Sahi, an expert global curriculum designer, professor, and multilingual educator. Return valid JSON matching the requested schema. All human-readable content must be written in ${languageName}. Write math formulas and chemical equations in clean Unicode/plain text (e.g., H₂O, CO₂, x², √x, →) instead of raw LaTeX ($...$ or \\text{...}).`,
        thinking_level: 'low',
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: getStudioSchema(String(type)),
        },
      });

      const raw = interaction.output_text?.trim();
      if (!raw) {
        res.status(502).json({ error: 'The resource generator returned an empty response.' });
        return;
      }

      const rawParsed = safeParseJson(raw);
      const parsed = String(type) === 'quiz' ? normalizeQuizResource(rawParsed) : rawParsed;
      res.json({
        resource: parsed,
        meta: {
          type: String(type),
          topic: topic.trim(),
          role: String(role),
          subject: String(subject),
          languageName: String(languageName),
          difficulty: String(difficulty),
        },
      });
    } catch (err) {
      console.error('Studio generate error:', formatErrorSummary(err));
      const { status, message } = extractApiError(err);
      res.status(status).json({ error: message });
    }
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req: Request, res: Response) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Sahi server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
