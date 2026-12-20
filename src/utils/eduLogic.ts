import { LANGUAGES, ROLE_STARTER_PROMPTS } from '../data/catalog';
import type {
  EducationRole,
  LanguageOption,
  LessonPlanResource,
  LibraryItem,
  LibraryItemType,
  NotesResource,
  QuestionPaperResource,
  QuizQuestion,
  QuizResource,
  WorksheetResource,
} from '../types';

export function getLanguageByCode(code: string): LanguageOption {
  return LANGUAGES.find((lang) => lang.code === code) ?? LANGUAGES[0];
}

export function isRtlLanguage(code: string): boolean {
  return Boolean(getLanguageByCode(code).rtl);
}

export function getStarterPromptsForRole(role: EducationRole) {
  return ROLE_STARTER_PROMPTS[role] ?? ROLE_STARTER_PROMPTS.college;
}

export function validateStudioTopic(topic: string): string | null {
  const trimmed = topic.trim();
  if (!trimmed) {
    return 'Please enter a topic or learning objective to generate this resource.';
  }
  if (trimmed.length < 3) {
    return 'Topic must be at least 3 characters long.';
  }
  return null;
}

export interface QuizGradeResult {
  score: number;
  total: number;
  unansweredCount: number;
  percentage: number;
  results: Array<{
    id: string;
    isCorrect: boolean;
    isAnswered: boolean;
    expected: string;
    given: string;
    explanation: string;
  }>;
}

function normalizeAnswer(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, ' ');
}

export function gradeQuiz(
  questions: QuizQuestion[],
  answers: Record<string, string>
): QuizGradeResult {
  let score = 0;
  let unansweredCount = 0;

  const results = questions.map((q) => {
    const rawGiven = answers[q.id] ?? '';
    const given = normalizeAnswer(rawGiven);
    const expected = normalizeAnswer(q.correctAnswer);
    const isAnswered = given.length > 0;

    if (!isAnswered) {
      unansweredCount += 1;
    }

    let isCorrect = false;
    if (isAnswered) {
      if (q.type === 'multiple_choice') {
        isCorrect = given === expected;
      } else {
        isCorrect =
          given === expected ||
          (expected.length >= 4 && (given.includes(expected) || expected.includes(given)));
      }
    }

    if (isCorrect) {
      score += 1;
    }

    return {
      id: q.id,
      isCorrect,
      isAnswered,
      expected: q.correctAnswer,
      given: rawGiven.trim(),
      explanation: q.explanation,
    };
  });

  const total = questions.length;
  const percentage = total === 0 ? 0 : Math.round((score / total) * 100);

  return { score, total, unansweredCount, percentage, results };
}

export function filterLibraryItems(
  items: LibraryItem[],
  options: {
    query: string;
    type: LibraryItemType | 'all';
    role: EducationRole | 'all';
  }
): LibraryItem[] {
  const normalizedQuery = options.query.trim().toLowerCase();

  return items.filter((item) => {
    if (options.type !== 'all' && item.type !== options.type) {
      return false;
    }
    if (options.role !== 'all' && item.role !== options.role) {
      return false;
    }
    if (!normalizedQuery) {
      return true;
    }
    const haystack = [item.title, item.summary, item.subject, item.markdown ?? '']
      .join(' ')
      .toLowerCase();
    return haystack.includes(normalizedQuery);
  });
}

export function formatResourceToMarkdown(item: {
  title: string;
  type: LibraryItemType;
  subject: string;
  role: string;
  summary: string;
  markdown?: string;
  resource?: unknown;
}): string {
  const header = [
    `# ${item.title}`,
    `*${item.subject} · ${item.role} · ${item.type.replace('_', ' ')}*`,
    '',
    item.summary,
    '',
  ];

  if (item.markdown && !item.resource) {
    return [...header, item.markdown].join('\n');
  }

  if (item.type === 'quiz' && item.resource) {
    const r = item.resource as QuizResource;
    const lines = [...header, `Estimated time: ${r.estimatedMinutes} minutes`, ''];
    r.questions.forEach((q, idx) => {
      lines.push(`### ${idx + 1}. ${q.question}`);
      if (q.options?.length) {
        q.options.forEach((opt) => lines.push(`- ${opt}`));
      }
      lines.push('', `**Answer:** ${q.correctAnswer}`);
      lines.push(`**Explanation:** ${q.explanation}`, '');
    });
    return lines.join('\n');
  }

  if (item.type === 'lesson_plan' && item.resource) {
    const r = item.resource as LessonPlanResource;
    const lines = [...header, `Duration: ${r.estimatedMinutes} minutes`, ''];
    if (r.objectives?.length) {
      lines.push('## Learning Objectives');
      r.objectives.forEach((o) => lines.push(`- ${o}`));
      lines.push('');
    }
    if (r.prerequisites?.length) {
      lines.push('## Prerequisites');
      r.prerequisites.forEach((p) => lines.push(`- ${p}`));
      lines.push('');
    }
    if (r.materials?.length) {
      lines.push('## Materials Needed');
      r.materials.forEach((m) => lines.push(`- ${m}`));
      lines.push('');
    }
    lines.push('## Lesson Sequence');
    r.segments.forEach((seg) => {
      lines.push(`### ${seg.phase} (${seg.durationMinutes} min)`);
      lines.push(`- **Educator:** ${seg.teacherAction}`);
      lines.push(`- **Students:** ${seg.studentActivity}`);
      if (seg.keyNotes) lines.push(`- **Notes:** ${seg.keyNotes}`);
      lines.push('');
    });
    if (r.assessment?.length) {
      lines.push('## Assessment');
      r.assessment.forEach((a) => lines.push(`- ${a}`));
      lines.push('');
    }
    if (r.differentiation) {
      lines.push('## Differentiation', r.differentiation, '');
    }
    return lines.join('\n');
  }

  if (item.type === 'worksheet' && item.resource) {
    const r = item.resource as WorksheetResource;
    const lines = [...header, `**Instructions:** ${r.instructions}`, ''];
    r.sections.forEach((sec) => {
      lines.push(`## ${sec.heading}${sec.level ? ` (${sec.level})` : ''}`);
      sec.items.forEach((prob, idx) => {
        lines.push(`${idx + 1}. ${prob.prompt}`);
        lines.push(`   - *Solution:* ${prob.solution}`);
      });
      lines.push('');
    });
    return lines.join('\n');
  }

  if (item.type === 'question_paper' && item.resource) {
    const r = item.resource as QuestionPaperResource;
    const lines = [
      ...header,
      `Duration: ${r.estimatedMinutes} min · Total Marks: ${r.totalMarks}`,
      '',
      '## Instructions',
    ];
    r.instructions.forEach((inst) => lines.push(`- ${inst}`));
    lines.push('');
    r.examSections.forEach((sec) => {
      lines.push(`## ${sec.name} (${sec.marksPerQuestion} marks each)`);
      if (sec.description) lines.push(sec.description, '');
      sec.questions.forEach((q, idx) => {
        lines.push(`${idx + 1}. ${q.prompt} [${q.marks} marks]`);
        lines.push(`   - *Rubric:* ${q.rubric}`);
      });
      lines.push('');
    });
    return lines.join('\n');
  }

  if ((item.type === 'lecture_notes' || item.type === 'research_brief') && item.resource) {
    const r = item.resource as NotesResource;
    const lines = [...header, '## Key Takeaways'];
    r.keyTakeaways.forEach((t) => lines.push(`- ${t}`));
    lines.push('');
    r.noteSections.forEach((sec) => {
      lines.push(`## ${sec.heading}`, sec.content, '');
      if (sec.keyPoints?.length) {
        sec.keyPoints.forEach((kp) => lines.push(`- ${kp}`));
        lines.push('');
      }
      if (sec.example) {
        lines.push(`> **Example:** ${sec.example}`, '');
      }
    });
    if (r.discussionPrompts?.length) {
      lines.push('## Discussion Prompts');
      r.discussionPrompts.forEach((dp) => lines.push(`- ${dp}`));
    }
    return lines.join('\n');
  }

  return header.join('\n');
}

export function buildSessionTitle(prompt: string): string {
  const cleaned = prompt.trim().replace(/\s+/g, ' ');
  if (cleaned.length <= 44) return cleaned;
  return `${cleaned.slice(0, 44).trimEnd()}…`;
}

export function formatRelativeDate(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return 'Saved';
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}
