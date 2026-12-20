import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildSessionTitle,
  filterLibraryItems,
  formatResourceToMarkdown,
  getLanguageByCode,
  getStarterPromptsForRole,
  gradeQuiz,
  isRtlLanguage,
  validateStudioTopic,
} from './eduLogic';
import type { LibraryItem, QuizQuestion } from '../types';

test('getLanguageByCode returns exact language and falls back to English', () => {
  assert.equal(getLanguageByCode('ta').name, 'Tamil');
  assert.equal(getLanguageByCode('es').speechLocale, 'es-ES');
  assert.equal(getLanguageByCode('unknown-code').code, 'en');
});

test('isRtlLanguage detects Arabic, Urdu, and Persian', () => {
  assert.equal(isRtlLanguage('ar'), true);
  assert.equal(isRtlLanguage('ur'), true);
  assert.equal(isRtlLanguage('fa'), true);
  assert.equal(isRtlLanguage('en'), false);
  assert.equal(isRtlLanguage('hi'), false);
});

test('getStarterPromptsForRole adapts prompts per audience', () => {
  const school = getStarterPromptsForRole('school');
  const professor = getStarterPromptsForRole('professor');
  assert.ok(school.length >= 3);
  assert.ok(professor.length >= 3);
  assert.notEqual(school[0].title, professor[0].title);
});

test('validateStudioTopic catches empty and short topics', () => {
  assert.ok(validateStudioTopic('') !== null);
  assert.ok(validateStudioTopic('   ') !== null);
  assert.ok(validateStudioTopic('ab') !== null);
  assert.equal(validateStudioTopic('Photosynthesis'), null);
});

test('gradeQuiz computes score, unanswered count, and percentage accurately', () => {
  const questions: QuizQuestion[] = [
    {
      id: 'q1',
      type: 'multiple_choice',
      question: 'What is 2 + 2?',
      options: ['3', '4', '5', '6'],
      correctAnswer: '4',
      explanation: 'Adding 2 and 2 gives 4.',
    },
    {
      id: 'q2',
      type: 'short_answer',
      question: 'Which gas do plants absorb during photosynthesis?',
      correctAnswer: 'Carbon dioxide',
      explanation: 'Plants take in CO2 through stomata.',
    },
    {
      id: 'q3',
      type: 'multiple_choice',
      question: 'Capital of Japan?',
      options: ['Seoul', 'Tokyo', 'Beijing', 'Osaka'],
      correctAnswer: 'Tokyo',
      explanation: 'Tokyo is Japan’s capital.',
    },
  ];

  const graded = gradeQuiz(questions, {
    q1: '4',
    q2: 'carbon dioxide gas',
  });

  assert.equal(graded.score, 2);
  assert.equal(graded.total, 3);
  assert.equal(graded.unansweredCount, 1);
  assert.equal(graded.percentage, 67);
  assert.equal(graded.results[0].isCorrect, true);
  assert.equal(graded.results[1].isCorrect, true);
  assert.equal(graded.results[2].isAnswered, false);
});

test('filterLibraryItems filters by type, role, and case-insensitive search', () => {
  const items: LibraryItem[] = [
    {
      id: '1',
      type: 'quiz',
      title: 'Quadratic Equations Check',
      summary: 'Factoring and discriminant practice',
      subject: 'Mathematics',
      role: 'school',
      languageCode: 'en',
      createdAt: '2026-12-01T00:00:00Z',
    },
    {
      id: '2',
      type: 'lesson_plan',
      title: 'Photosynthesis Lab',
      summary: 'Interactive plant biology plan',
      subject: 'Biology',
      role: 'teacher',
      languageCode: 'en',
      createdAt: '2026-12-02T00:00:00Z',
    },
  ];

  assert.equal(filterLibraryItems(items, { query: '', type: 'all', role: 'all' }).length, 2);
  assert.equal(filterLibraryItems(items, { query: 'quadratic', type: 'all', role: 'all' }).length, 1);
  assert.equal(filterLibraryItems(items, { query: '', type: 'lesson_plan', role: 'teacher' }).length, 1);
  assert.equal(filterLibraryItems(items, { query: 'quadratic', type: 'lesson_plan', role: 'all' }).length, 0);
});

test('formatResourceToMarkdown exports quiz and explanation cleanly', () => {
  const md = formatResourceToMarkdown({
    title: 'Sample Quiz',
    type: 'quiz',
    subject: 'Physics',
    role: 'school',
    summary: 'Motion basics',
    resource: {
      title: 'Sample Quiz',
      summary: 'Motion basics',
      estimatedMinutes: 10,
      questions: [
        {
          id: 'q1',
          type: 'multiple_choice',
          question: 'Unit of force?',
          options: ['Newton', 'Joule'],
          correctAnswer: 'Newton',
          explanation: 'SI unit of force is the Newton (N).',
        },
      ],
    },
  });

  assert.ok(md.includes('# Sample Quiz'));
  assert.ok(md.includes('Unit of force?'));
  assert.ok(md.includes('**Answer:** Newton'));
});

test('buildSessionTitle trims and truncates long prompts', () => {
  assert.equal(buildSessionTitle('Explain gravity'), 'Explain gravity');
  const long = buildSessionTitle(
    'Can you explain the entire derivation of Euler’s identity step by step with complex numbers?'
  );
  assert.ok(long.endsWith('…'));
  assert.ok(long.length <= 45);
});
