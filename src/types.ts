export type EducationRole = 'school' | 'college' | 'teacher' | 'professor';

export type DepthLevel = 'foundations' | 'standard' | 'deep';

export type AppView = 'tutor' | 'search' | 'voice' | 'studio' | 'library';

export type VoiceId = 'Kore' | 'Puck' | 'Charon' | 'Fenrir' | 'Zephyr';

export type StudioResourceType =
  | 'lesson_plan'
  | 'quiz'
  | 'lecture_notes'
  | 'worksheet'
  | 'question_paper'
  | 'research_brief';

export type LibraryItemType = StudioResourceType | 'explanation';

export interface LanguageOption {
  code: string;
  speechLocale: string;
  name: string;
  nativeName: string;
  rtl?: boolean;
  region: string;
}

export interface RoleOption {
  id: EducationRole;
  label: string;
  shortLabel: string;
  audience: string;
  summary: string;
}

export interface VoiceOption {
  id: VoiceId;
  label: string;
  tone: string;
}

export interface UserPreferences {
  displayName: string;
  role: EducationRole;
  subject: string;
  languageCode: string;
  depth: DepthLevel;
  stepByStep: boolean;
  voice: VoiceId;
  theme: 'light' | 'dark';
}

export interface SourceCitation {
  url: string;
  title: string;
}

export interface StudyAttachment {
  name: string;
  kind: 'image' | 'pdf' | 'text';
  mimeType: string;
  data: string; // base64 for image/pdf
  textContent?: string; // extracted text for .txt/.md/.csv
  previewUrl?: string; // object URL for images
  sizeBytes?: number;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestamp: string;
  languageCode: string;
  attachment?: {
    name: string;
    kind: 'image' | 'pdf' | 'text';
    previewUrl?: string;
  };
  sources?: SourceCitation[];
  usedSearch?: boolean;
  inputMode?: 'text' | 'voice';
  error?: boolean;
}

export interface TutorSession {
  id: string;
  title: string;
  role: EducationRole;
  subject: string;
  languageCode: string;
  depth: DepthLevel;
  stepByStep: boolean;
  messages: ChatMessage[];
  updatedAt: string;
}

export interface VoiceTurn {
  id: string;
  spokenLanguageCode: string;
  responseLanguageCode: string;
  transcript: string;
  answer: string;
  timestamp: string;
  audioUrl?: string;
}

export interface SearchEntry {
  id: string;
  query: string;
  answer: string;
  sources: SourceCitation[];
  grounded?: boolean;
  note?: string;
  languageCode: string;
  subject: string;
  timestamp: string;
}

export interface QuizQuestion {
  id: string;
  question: string;
  type: 'multiple_choice' | 'short_answer';
  options?: string[];
  correctAnswer: string;
  explanation: string;
  hint?: string;
}

export interface QuizResource {
  title: string;
  summary: string;
  estimatedMinutes: number;
  questions: QuizQuestion[];
}

export interface LessonSegment {
  phase: string;
  durationMinutes: number;
  teacherAction: string;
  studentActivity: string;
  keyNotes?: string;
}

export interface LessonPlanResource {
  title: string;
  summary: string;
  estimatedMinutes: number;
  objectives: string[];
  prerequisites?: string[];
  materials?: string[];
  segments: LessonSegment[];
  assessment: string[];
  differentiation?: string;
}

export interface WorksheetSection {
  heading: string;
  level?: string;
  items: Array<{
    prompt: string;
    solution: string;
  }>;
}

export interface WorksheetResource {
  title: string;
  summary: string;
  estimatedMinutes: number;
  instructions: string;
  sections: WorksheetSection[];
}

export interface ExamSection {
  name: string;
  description?: string;
  marksPerQuestion: number;
  questions: Array<{
    prompt: string;
    marks: number;
    rubric: string;
  }>;
}

export interface QuestionPaperResource {
  title: string;
  summary: string;
  estimatedMinutes: number;
  totalMarks: number;
  instructions: string[];
  examSections: ExamSection[];
}

export interface NotesResource {
  title: string;
  summary: string;
  estimatedMinutes: number;
  keyTakeaways: string[];
  noteSections: Array<{
    heading: string;
    content: string;
    keyPoints?: string[];
    example?: string;
  }>;
  discussionPrompts?: string[];
}

export type StructuredResource =
  | QuizResource
  | LessonPlanResource
  | WorksheetResource
  | QuestionPaperResource
  | NotesResource;

export interface LibraryItem {
  id: string;
  type: LibraryItemType;
  title: string;
  summary: string;
  subject: string;
  role: EducationRole;
  languageCode: string;
  createdAt: string;
  isSample?: boolean;
  markdown?: string;
  sources?: SourceCitation[];
  resource?: StructuredResource;
}
