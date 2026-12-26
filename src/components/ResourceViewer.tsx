import { useState } from 'react';
import {
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  HelpCircle,
  Printer,
  RotateCcw,
  Save,
  XCircle,
} from 'lucide-react';
import type {
  LessonPlanResource,
  LibraryItemType,
  NotesResource,
  QuestionPaperResource,
  QuizResource,
  SourceCitation,
  StructuredResource,
  WorksheetResource,
} from '../types';
import { formatResourceToMarkdown, gradeQuiz, isRtlLanguage } from '../utils/eduLogic';
import { AudioControls } from './AudioPlayerBar';
import { MarkdownContent } from './MarkdownContent';

interface ResourceViewerProps {
  id?: string;
  title: string;
  type: LibraryItemType;
  subject: string;
  role: string;
  summary: string;
  languageCode: string;
  markdown?: string;
  sources?: SourceCitation[];
  resource?: StructuredResource;
  onSave?: () => void;
  isSaved?: boolean;
  onCopy?: () => void;
  onDownload?: () => void;
  audioStatus?: 'idle' | 'loading' | 'playing' | 'paused';
  onPlayAudio?: (text: string) => void;
  onPauseAudio?: () => void;
  onStopAudio?: () => void;
  copied?: boolean;
}

export function ResourceViewer({
  id = 'resource',
  title,
  type,
  subject,
  role,
  summary,
  languageCode,
  markdown,
  sources,
  resource,
  onSave,
  isSaved = false,
  onCopy,
  onDownload,
  audioStatus = 'idle',
  onPlayAudio,
  onPauseAudio,
  onStopAudio,
  copied = false,
}: ResourceViewerProps) {
  const rtl = isRtlLanguage(languageCode);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [submitted, setSubmitted] = useState(false);
  const [showHints, setShowHints] = useState<Record<string, boolean>>({});
  const [showSolutions, setShowSolutions] = useState(false);
  const [showRubrics, setShowRubrics] = useState(false);

  const quizData = type === 'quiz' && resource ? (resource as QuizResource) : null;
  const lessonData = type === 'lesson_plan' && resource ? (resource as LessonPlanResource) : null;
  const worksheetData = type === 'worksheet' && resource ? (resource as WorksheetResource) : null;
  const examData = type === 'question_paper' && resource ? (resource as QuestionPaperResource) : null;
  const notesData =
    (type === 'lecture_notes' || type === 'research_brief') && resource
      ? (resource as NotesResource)
      : null;

  const gradeResult = quizData && submitted ? gradeQuiz(quizData.questions, answers) : null;

  const speakableText = resource
    ? formatResourceToMarkdown({ title, type, subject, role, summary, resource })
    : markdown
    ? `${title}. ${markdown}`
    : [title, summary].filter(Boolean).join('. ');

  const actionBtnClass =
    'inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#DFE4EE] bg-white px-3 py-1.5 text-xs font-medium text-[#334155] hover:bg-[#EDF1F7] dark:border-[#1E2D4A] dark:bg-[#131E35] dark:text-[#E2E8F0] dark:hover:bg-[#1B2B4B] transition-colors cursor-pointer';

  return (
    <article
      dir={rtl ? 'rtl' : 'ltr'}
      className="rounded-2xl border border-[#DFE4EE] bg-white p-6 sm:p-8 shadow-xs dark:border-[#1E2D4A] dark:bg-[#0E1628]"
    >
      {/* Clean unboxed metadata header */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#DFE4EE] pb-5 dark:border-[#1E2D4A]">
        <div className="min-w-0 flex-1">
          <p className="text-xs font-medium text-[#64748B] dark:text-[#94A3B8]">
            {subject}
            <span className="mx-2" aria-hidden="true">·</span>
            <span className="capitalize">{role}</span>
            <span className="mx-2" aria-hidden="true">·</span>
            <span className="capitalize">{type.replace('_', ' ')}</span>
            {resource && 'estimatedMinutes' in resource && resource.estimatedMinutes ? (
              <>
                <span className="mx-2" aria-hidden="true">·</span>
                <span className="font-mono-num">{resource.estimatedMinutes} min</span>
              </>
            ) : null}
          </p>
          <h2 className="font-display mt-1.5 text-2xl sm:text-3xl font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
            {title}
          </h2>
          {summary && (
            <p className="mt-2 max-w-[70ch] text-sm sm:text-base text-[#475569] dark:text-[#CBD5E1] leading-relaxed">
              {summary}
            </p>
          )}
        </div>
      </div>

      {/* Action bar */}
      <div className="no-print flex flex-wrap items-center gap-2 border-b border-[#DFE4EE] py-3 dark:border-[#1E2D4A]">
        {onSave && (
          <button
            type="button"
            onClick={onSave}
            disabled={isSaved}
            className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
              isSaved
                ? 'bg-[#ECFDF5] text-[#047857] dark:bg-[#052E22] dark:text-[#6EE7B7]'
                : 'bg-[#1D4ED8] text-white hover:bg-[#1E40AF]'
            }`}
          >
            {isSaved ? <CheckCircle2 className="h-3.5 w-3.5" /> : <Save className="h-3.5 w-3.5" />}
            {isSaved ? 'Saved to Library' : 'Save to Library'}
          </button>
        )}
        {onPlayAudio && onPauseAudio && onStopAudio && (
          <AudioControls
            id={id}
            status={audioStatus}
            onPlay={() => onPlayAudio(speakableText)}
            onPause={onPauseAudio}
            onStop={onStopAudio}
          />
        )}
        {onCopy && (
          <button type="button" onClick={onCopy} className={actionBtnClass}>
            <Copy className="h-3.5 w-3.5" />
            {copied ? 'Copied' : 'Copy Markdown'}
          </button>
        )}
        {onDownload && (
          <button type="button" onClick={onDownload} className={actionBtnClass}>
            <Download className="h-3.5 w-3.5" />
            Download .md
          </button>
        )}
        <button type="button" onClick={() => window.print()} className={actionBtnClass}>
          <Printer className="h-3.5 w-3.5" />
          Print
        </button>
      </div>

      {/* Plain Markdown Explanation */}
      {markdown && !resource && (
        <div className="pt-6 max-w-[75ch]">
          <MarkdownContent content={markdown} rtl={rtl} />
        </div>
      )}

      {/* Optional Grounded Source Links */}
      {sources && sources.length > 0 && (
        <div className="mt-6 border-t border-[#DFE4EE] pt-4 dark:border-[#1E2D4A]">
          <p className="mb-2.5 text-xs font-semibold text-[#475569] dark:text-[#94A3B8]">
            References & source links
          </p>
          <div className="grid gap-2 sm:grid-cols-2">
            {sources.map((src) => (
              <a
                key={src.url}
                href={src.url}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-2 rounded-lg border border-[#DFE4EE] bg-[#F4F6FA] px-3 py-2 text-xs font-medium text-[#1D4ED8] hover:bg-[#EFF6FF] dark:border-[#1E2D4A] dark:bg-[#131E35] dark:text-[#93C5FD] dark:hover:bg-[#1B2B4B] transition-colors"
              >
                <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">{src.title}</span>
              </a>
            ))}
          </div>
        </div>
      )}

      {/* Interactive Quiz */}
      {quizData && (
        <div className="pt-6 space-y-6">
          {gradeResult && (
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#DFE4EE] bg-[#F4F6FA] px-5 py-4 dark:border-[#1E2D4A] dark:bg-[#131E35]">
              <div>
                <p className="text-xs font-medium text-[#475569] dark:text-[#94A3B8]">Quiz Results</p>
                <p className="font-mono-num mt-0.5 text-xl font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
                  {gradeResult.score} / {gradeResult.total} correct ({gradeResult.percentage}%)
                </p>
                {gradeResult.unansweredCount > 0 && (
                  <p className="mt-1 text-xs text-[#B45309] dark:text-[#FCD34D]">
                    {gradeResult.unansweredCount} question{gradeResult.unansweredCount === 1 ? '' : 's'} left unanswered.
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => {
                  setAnswers({});
                  setSubmitted(false);
                }}
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#C6D0E1] bg-white px-3.5 py-2 text-xs font-medium text-[#0F172A] hover:bg-[#EDF1F7] dark:border-[#243554] dark:bg-[#0E1628] dark:text-[#F1F5F9] dark:hover:bg-[#1B2B4B] transition-colors cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Retake Quiz
              </button>
            </div>
          )}

          {quizData.questions.map((q, index) => {
            const result = gradeResult?.results.find((r) => r.id === q.id);
            const hintOpen = Boolean(showHints[q.id]);

            return (
              <div
                key={q.id}
                className="border-b border-[#DFE4EE] pb-6 last:border-b-0 last:pb-0 dark:border-[#1E2D4A]"
              >
                <div className="flex items-start justify-between gap-4">
                  <h3 className="text-base font-semibold text-[#0F172A] dark:text-[#F8FAFC] leading-snug">
                    <span className="font-mono-num mr-2 text-[#1D4ED8] dark:text-[#60A5FA]">{index + 1}.</span>
                    {q.question}
                  </h3>
                  {result && (
                    <span
                      className={`inline-flex items-center gap-1 whitespace-nowrap shrink-0 text-xs font-semibold ${
                        result.isCorrect
                          ? 'text-[#047857] dark:text-[#6EE7B7]'
                          : 'text-[#B91C1C] dark:text-[#FCA5A5]'
                      }`}
                    >
                      {result.isCorrect ? (
                        <>
                          <CheckCircle2 className="h-4 w-4" /> Correct
                        </>
                      ) : (
                        <>
                          <XCircle className="h-4 w-4" /> Review
                        </>
                      )}
                    </span>
                  )}
                </div>

                {q.type === 'multiple_choice' && q.options && q.options.length > 0 ? (
                  <fieldset className="mt-3 space-y-2">
                    <legend className="sr-only">Options for question {index + 1}</legend>
                    {q.options.map((option) => {
                      const selected = answers[q.id] === option;
                      const isCorrectOption =
                        submitted && option.trim().toLowerCase() === q.correctAnswer.trim().toLowerCase();
                      const isWrongSelected = submitted && selected && !isCorrectOption;

                      return (
                        <label
                          key={option}
                          className={`flex items-center gap-3 rounded-lg border px-4 py-3 text-sm transition-colors cursor-pointer ${
                            isCorrectOption
                              ? 'border-[#047857] bg-[#ECFDF5] text-[#064E3B] dark:border-[#10B981] dark:bg-[#052E22] dark:text-[#A7F3D0]'
                              : isWrongSelected
                              ? 'border-[#B91C1C] bg-[#FEF2F2] text-[#7F1D1D] dark:border-[#EF4444] dark:bg-[#2A1215] dark:text-[#FECACA]'
                              : selected
                              ? 'border-[#1D4ED8] bg-[#EFF6FF] text-[#1E3A8A] dark:border-[#60A5FA] dark:bg-[#16233E] dark:text-[#BFDBFE]'
                              : 'border-[#DFE4EE] bg-white text-[#1E293B] hover:bg-[#F4F6FA] dark:border-[#1E2D4A] dark:bg-[#0B1120] dark:text-[#E2E8F0] dark:hover:bg-[#131E35]'
                          }`}
                        >
                          <input
                            type="radio"
                            name={`quiz-${q.id}`}
                            value={option}
                            checked={selected}
                            disabled={submitted}
                            onChange={() => setAnswers((prev) => ({ ...prev, [q.id]: option }))}
                            className={submitted ? 'sr-only' : 'h-4 w-4 accent-[#1D4ED8]'}
                          />
                          {submitted && isCorrectOption && (
                            <CheckCircle2 aria-hidden="true" className="h-4 w-4 shrink-0 text-[#047857] dark:text-[#34D399]" />
                          )}
                          {submitted && isWrongSelected && (
                            <XCircle aria-hidden="true" className="h-4 w-4 shrink-0 text-[#B91C1C] dark:text-[#F87171]" />
                          )}
                          {submitted && !isCorrectOption && !isWrongSelected && (
                            <span
                              aria-hidden="true"
                              className="h-4 w-4 shrink-0 rounded-full border border-[#CBD5E1] dark:border-[#334155]"
                            />
                          )}
                          <span>{option}</span>
                        </label>
                      );
                    })}
                  </fieldset>
                ) : (
                  <div className="mt-3">
                    <label htmlFor={`short-${q.id}`} className="sr-only">
                      Your answer for question {index + 1}
                    </label>
                    <input
                      id={`short-${q.id}`}
                      type="text"
                      value={answers[q.id] ?? ''}
                      disabled={submitted}
                      onChange={(e) => setAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))}
                      placeholder="Type your answer..."
                      className="w-full max-w-md rounded-lg border border-[#C6D0E1] bg-white px-3.5 py-2.5 text-sm text-[#0F172A] focus:border-[#1D4ED8] dark:border-[#243554] dark:bg-[#0B1120] dark:text-[#F1F5F9]"
                    />
                  </div>
                )}

                {q.hint && !submitted && (
                  <div className="mt-2.5">
                    <button
                      type="button"
                      onClick={() => setShowHints((prev) => ({ ...prev, [q.id]: !prev[q.id] }))}
                      className="inline-flex items-center gap-1 text-xs font-medium text-[#475569] hover:text-[#1D4ED8] dark:text-[#94A3B8] dark:hover:text-[#60A5FA] cursor-pointer"
                    >
                      <HelpCircle className="h-3.5 w-3.5" />
                      {hintOpen ? 'Hide hint' : 'Show hint'}
                    </button>
                    {hintOpen && (
                      <p className="mt-1.5 text-xs text-[#475569] dark:text-[#CBD5E1]">{q.hint}</p>
                    )}
                  </div>
                )}

                {submitted && (
                  <div className="mt-3 rounded-lg border border-[#DFE4EE] bg-[#F4F6FA] px-4 py-3 text-sm text-[#1E293B] dark:border-[#1E2D4A] dark:bg-[#131E35] dark:text-[#E2E8F0]">
                    <p className="font-medium text-[#0F172A] dark:text-[#F8FAFC]">
                      Expected answer:{' '}
                      <span className="text-[#047857] dark:text-[#6EE7B7]">{q.correctAnswer}</span>
                    </p>
                    <p className="mt-1 text-[#475569] dark:text-[#CBD5E1]">{q.explanation}</p>
                  </div>
                )}
              </div>
            );
          })}

          {!submitted && (
            <div className="pt-2">
              <button
                type="button"
                onClick={() => setSubmitted(true)}
                className="rounded-lg bg-[#1D4ED8] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#1E40AF] transition-colors cursor-pointer"
              >
                Check Answers
              </button>
            </div>
          )}
        </div>
      )}

      {/* Lesson Plan */}
      {lessonData && (
        <div className="pt-6 space-y-7">
          {lessonData.objectives?.length > 0 && (
            <section>
              <h3 className="font-display text-lg font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
                Learning Objectives
              </h3>
              <ul className="mt-2.5 list-disc space-y-1.5 pl-5 text-sm text-[#334155] dark:text-[#CBD5E1]">
                {lessonData.objectives.map((item, i) => (
                  <li key={i}>{item}</li>
                ))}
              </ul>
            </section>
          )}

          <div className="grid gap-6 sm:grid-cols-2">
            {lessonData.prerequisites && lessonData.prerequisites.length > 0 && (
              <section>
                <h3 className="font-display text-base font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
                  Prerequisites
                </h3>
                <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-[#475569] dark:text-[#CBD5E1]">
                  {lessonData.prerequisites.map((item, i) => (
                    <li key={i}>{item}</li>
                  ))}
                </ul>
              </section>
            )}
            {lessonData.materials && lessonData.materials.length > 0 && (
              <section>
                <h3 className="font-display text-base font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
                  Materials
                </h3>
                <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-[#475569] dark:text-[#CBD5E1]">
                  {lessonData.materials.map((item, i) => (
                    <li key={i}>{item}</li>
                  ))}
                </ul>
              </section>
            )}
          </div>

          <section>
            <h3 className="font-display text-lg font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
              Lesson Sequence
            </h3>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full border-collapse text-sm">
                <thead>
                  <tr className="border-b border-[#C6D0E1] text-left text-xs font-semibold text-[#475569] dark:border-[#243554] dark:text-[#94A3B8]">
                    <th className="py-2.5 pr-4">Phase</th>
                    <th className="py-2.5 pr-4 whitespace-nowrap">Time</th>
                    <th className="py-2.5 pr-4">Educator Action</th>
                    <th className="py-2.5">Student Activity</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#DFE4EE] dark:divide-[#1E2D4A]">
                  {lessonData.segments.map((seg, i) => (
                    <tr key={i} className="align-top">
                      <td className="py-3.5 pr-4 font-medium text-[#0F172A] dark:text-[#F8FAFC] min-w-[160px]">
                        <div>{seg.phase}</div>
                        {seg.keyNotes && (
                          <p className="mt-1 text-xs font-normal text-[#64748B] dark:text-[#94A3B8]">
                            {seg.keyNotes}
                          </p>
                        )}
                      </td>
                      <td className="py-3.5 pr-4 font-mono-num whitespace-nowrap text-[#1D4ED8] dark:text-[#60A5FA]">
                        {seg.durationMinutes} min
                      </td>
                      <td className="py-3.5 pr-4 text-[#334155] dark:text-[#CBD5E1]">{seg.teacherAction}</td>
                      <td className="py-3.5 text-[#334155] dark:text-[#CBD5E1]">{seg.studentActivity}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {lessonData.assessment?.length > 0 && (
            <section>
              <h3 className="font-display text-lg font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
                Assessment Checks
              </h3>
              <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm text-[#334155] dark:text-[#CBD5E1]">
                {lessonData.assessment.map((item, i) => (
                  <li key={i}>{item}</li>
                ))}
              </ul>
            </section>
          )}

          {lessonData.differentiation && (
            <section className="rounded-xl border border-[#DFE4EE] bg-[#F4F6FA] p-4 dark:border-[#1E2D4A] dark:bg-[#131E35]">
              <h3 className="font-display text-base font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
                Differentiation & Support
              </h3>
              <p className="mt-1.5 text-sm text-[#334155] dark:text-[#CBD5E1] leading-relaxed">
                {lessonData.differentiation}
              </p>
            </section>
          )}
        </div>
      )}

      {/* Worksheet */}
      {worksheetData && (
        <div className="pt-6 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-[#334155] dark:text-[#CBD5E1]">{worksheetData.instructions}</p>
            <button
              type="button"
              onClick={() => setShowSolutions((v) => !v)}
              className={`no-print ${actionBtnClass}`}
            >
              {showSolutions ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              {showSolutions ? 'Hide Answer Key' : 'Show Answer Key'}
            </button>
          </div>

          {worksheetData.sections.map((section, si) => (
            <section key={si} className="space-y-3 border-t border-[#DFE4EE] pt-5 dark:border-[#1E2D4A]">
              <h3 className="font-display text-lg font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
                {section.heading}
                {section.level && (
                  <span className="ml-2 font-sans text-xs font-normal text-[#64748B] dark:text-[#94A3B8]">
                    · {section.level}
                  </span>
                )}
              </h3>
              <ol className="space-y-4">
                {section.items.map((item, ii) => (
                  <li key={ii} className="text-sm text-[#1E293B] dark:text-[#E2E8F0]">
                    <p>
                      <span className="font-mono-num mr-2 font-medium text-[#1D4ED8] dark:text-[#60A5FA]">
                        {ii + 1}.
                      </span>
                      {item.prompt}
                    </p>
                    {showSolutions && (
                      <div className="mt-2 rounded-lg border border-[#DFE4EE] bg-[#F4F6FA] px-3.5 py-2.5 text-xs text-[#334155] dark:border-[#1E2D4A] dark:bg-[#131E35] dark:text-[#CBD5E1]">
                        <span className="font-semibold text-[#047857] dark:text-[#6EE7B7]">Solution: </span>
                        {item.solution}
                      </div>
                    )}
                  </li>
                ))}
              </ol>
            </section>
          ))}
        </div>
      )}

      {/* Question Paper / Exam */}
      {examData && (
        <div className="pt-6 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#DFE4EE] bg-[#F4F6FA] px-4 py-3 text-sm dark:border-[#1E2D4A] dark:bg-[#131E35]">
            <span className="font-mono-num font-medium text-[#0F172A] dark:text-[#F8FAFC]">
              Total Marks: {examData.totalMarks} · Time Allowed: {examData.estimatedMinutes} minutes
            </span>
            <button
              type="button"
              onClick={() => setShowRubrics((v) => !v)}
              className={`no-print ${actionBtnClass}`}
            >
              {showRubrics ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              {showRubrics ? 'Hide Grading Rubrics' : 'Show Grading Rubrics'}
            </button>
          </div>

          {examData.instructions?.length > 0 && (
            <section>
              <h3 className="text-sm font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
                Candidate Instructions
              </h3>
              <ul className="mt-1.5 list-disc space-y-1 pl-5 text-sm text-[#475569] dark:text-[#CBD5E1]">
                {examData.instructions.map((inst, i) => (
                  <li key={i}>{inst}</li>
                ))}
              </ul>
            </section>
          )}

          {examData.examSections.map((sec, si) => (
            <section key={si} className="space-y-3 border-t border-[#DFE4EE] pt-5 dark:border-[#1E2D4A]">
              <div className="flex items-baseline justify-between gap-4">
                <h3 className="font-display text-lg font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
                  {sec.name}
                </h3>
                <span className="font-mono-num text-xs text-[#64748B] dark:text-[#94A3B8] whitespace-nowrap">
                  {sec.marksPerQuestion} marks each
                </span>
              </div>
              {sec.description && (
                <p className="text-sm text-[#475569] dark:text-[#CBD5E1]">{sec.description}</p>
              )}
              <ol className="space-y-4">
                {sec.questions.map((q, qi) => (
                  <li key={qi} className="text-sm text-[#1E293B] dark:text-[#E2E8F0]">
                    <div className="flex items-start justify-between gap-4">
                      <p>
                        <span className="font-mono-num mr-2 font-medium text-[#1D4ED8] dark:text-[#60A5FA]">
                          {qi + 1}.
                        </span>
                        {q.prompt}
                      </p>
                      <span className="font-mono-num shrink-0 whitespace-nowrap text-xs font-medium text-[#475569] dark:text-[#94A3B8]">
                        [{q.marks}m]
                      </span>
                    </div>
                    {showRubrics && (
                      <div className="mt-2 rounded-lg border border-[#DFE4EE] bg-[#F4F6FA] px-3.5 py-2.5 text-xs text-[#334155] dark:border-[#1E2D4A] dark:bg-[#131E35] dark:text-[#CBD5E1]">
                        <span className="font-semibold text-[#0F172A] dark:text-[#F8FAFC]">Rubric: </span>
                        {q.rubric}
                      </div>
                    )}
                  </li>
                ))}
              </ol>
            </section>
          ))}
        </div>
      )}

      {/* Lecture Notes & Research Brief */}
      {notesData && (
        <div className="pt-6 space-y-6 max-w-[75ch]">
          {notesData.keyTakeaways?.length > 0 && (
            <section className="rounded-xl border border-[#DFE4EE] bg-[#F4F6FA] p-4 dark:border-[#1E2D4A] dark:bg-[#131E35]">
              <h3 className="font-display text-base font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
                Key Takeaways
              </h3>
              <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm text-[#334155] dark:text-[#CBD5E1]">
                {notesData.keyTakeaways.map((kt, i) => (
                  <li key={i}>{kt}</li>
                ))}
              </ul>
            </section>
          )}

          {notesData.noteSections.map((sec, si) => (
            <section
              key={si}
              className="space-y-2.5 border-t border-[#DFE4EE] pt-5 first:border-t-0 first:pt-0 dark:border-[#1E2D4A]"
            >
              <h3 className="font-display text-xl font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
                {sec.heading}
              </h3>
              <MarkdownContent content={sec.content} rtl={rtl} />
              {sec.keyPoints && sec.keyPoints.length > 0 && (
                <ul className="list-disc space-y-1 pl-5 text-sm text-[#334155] dark:text-[#CBD5E1]">
                  {sec.keyPoints.map((kp, i) => (
                    <li key={i}>{kp}</li>
                  ))}
                </ul>
              )}
              {sec.example && (
                <div className="rounded-lg border border-[#DFE4EE] bg-[#F4F6FA] px-4 py-3 text-sm text-[#334155] dark:border-[#1E2D4A] dark:bg-[#131E35] dark:text-[#CBD5E1]">
                  <span className="font-semibold text-[#0F172A] dark:text-[#F8FAFC]">Example: </span>
                  {sec.example}
                </div>
              )}
            </section>
          ))}

          {notesData.discussionPrompts && notesData.discussionPrompts.length > 0 && (
            <section className="border-t border-[#DFE4EE] pt-5 dark:border-[#1E2D4A]">
              <h3 className="font-display text-lg font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
                Seminar & Discussion Prompts
              </h3>
              <ol className="mt-2 list-decimal space-y-1.5 pl-5 text-sm text-[#334155] dark:text-[#CBD5E1]">
                {notesData.discussionPrompts.map((dp, i) => (
                  <li key={i}>{dp}</li>
                ))}
              </ol>
            </section>
          )}
        </div>
      )}
    </article>
  );
}
