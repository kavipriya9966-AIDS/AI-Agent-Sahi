import type {
  EducationRole,
  LanguageOption,
  RoleOption,
  StudioResourceType,
  VoiceOption,
} from '../types';

export const ROLES: RoleOption[] = [
  {
    id: 'school',
    label: 'School Student',
    shortLabel: 'School',
    audience: 'Grades 5–12',
    summary: 'Clear step-by-step concept explanations, homework help, and doubt clarification with everyday analogies.',
  },
  {
    id: 'college',
    label: 'College Student',
    shortLabel: 'College',
    audience: 'Undergraduate & Graduate',
    summary: 'Rigorous academic breakdowns, programming assistance, problem solving, and project guidance.',
  },
  {
    id: 'teacher',
    label: 'Teacher',
    shortLabel: 'Teacher',
    audience: 'School & College Faculty',
    summary: 'Lesson plans, classroom analogies, misconception checks, quizzes, worksheets, and notes.',
  },
  {
    id: 'professor',
    label: 'Professor & Lecturer',
    shortLabel: 'Professor',
    audience: 'Higher Education & Research',
    summary: 'Lecture outlines, scholarly synthesis, formal derivations, exam rubrics, and research briefs.',
  },
];

export const SUBJECTS = [
  'Mathematics',
  'Physics',
  'Chemistry',
  'Biology',
  'Computer Science',
  'Engineering',
  'Languages & Literature',
  'History',
  'Geography',
  'Economics & Finance',
  'Psychology',
  'Medicine & Health',
  'General Academics',
];

export const LANGUAGES: LanguageOption[] = [
  { code: 'en', speechLocale: 'en-US', name: 'English', nativeName: 'English', region: 'Global' },
  { code: 'es', speechLocale: 'es-ES', name: 'Spanish', nativeName: 'Español', region: 'Europe & Americas' },
  { code: 'fr', speechLocale: 'fr-FR', name: 'French', nativeName: 'Français', region: 'Europe & Africa' },
  { code: 'de', speechLocale: 'de-DE', name: 'German', nativeName: 'Deutsch', region: 'Europe' },
  { code: 'hi', speechLocale: 'hi-IN', name: 'Hindi', nativeName: 'हिन्दी', region: 'South Asia' },
  { code: 'ta', speechLocale: 'ta-IN', name: 'Tamil', nativeName: 'தமிழ்', region: 'South Asia' },
  { code: 'te', speechLocale: 'te-IN', name: 'Telugu', nativeName: 'తెలుగు', region: 'South Asia' },
  { code: 'kn', speechLocale: 'kn-IN', name: 'Kannada', nativeName: 'ಕನ್ನಡ', region: 'South Asia' },
  { code: 'ml', speechLocale: 'ml-IN', name: 'Malayalam', nativeName: 'മലയാളം', region: 'South Asia' },
  { code: 'bn', speechLocale: 'bn-IN', name: 'Bengali', nativeName: 'বাংলা', region: 'South Asia' },
  { code: 'mr', speechLocale: 'mr-IN', name: 'Marathi', nativeName: 'मराठी', region: 'South Asia' },
  { code: 'gu', speechLocale: 'gu-IN', name: 'Gujarati', nativeName: 'ગુજરાતી', region: 'South Asia' },
  { code: 'pa', speechLocale: 'pa-IN', name: 'Punjabi', nativeName: 'ਪੰਜਾਬੀ', region: 'South Asia' },
  { code: 'ur', speechLocale: 'ur-PK', name: 'Urdu', nativeName: 'اردو', rtl: true, region: 'South Asia' },
  { code: 'ar', speechLocale: 'ar-SA', name: 'Arabic', nativeName: 'العربية', rtl: true, region: 'Middle East & Africa' },
  { code: 'fa', speechLocale: 'fa-IR', name: 'Persian', nativeName: 'فارسی', rtl: true, region: 'West Asia' },
  { code: 'zh', speechLocale: 'zh-CN', name: 'Mandarin Chinese', nativeName: '中文 (简体)', region: 'East Asia' },
  { code: 'ja', speechLocale: 'ja-JP', name: 'Japanese', nativeName: '日本語', region: 'East Asia' },
  { code: 'ko', speechLocale: 'ko-KR', name: 'Korean', nativeName: '한국어', region: 'East Asia' },
  { code: 'pt', speechLocale: 'pt-BR', name: 'Portuguese', nativeName: 'Português', region: 'Americas & Europe' },
  { code: 'ru', speechLocale: 'ru-RU', name: 'Russian', nativeName: 'Русский', region: 'Eurasia' },
  { code: 'it', speechLocale: 'it-IT', name: 'Italian', nativeName: 'Italiano', region: 'Europe' },
  { code: 'nl', speechLocale: 'nl-NL', name: 'Dutch', nativeName: 'Nederlands', region: 'Europe' },
  { code: 'tr', speechLocale: 'tr-TR', name: 'Turkish', nativeName: 'Türkçe', region: 'Eurasia' },
  { code: 'vi', speechLocale: 'vi-VN', name: 'Vietnamese', nativeName: 'Tiếng Việt', region: 'Southeast Asia' },
  { code: 'th', speechLocale: 'th-TH', name: 'Thai', nativeName: 'ไทย', region: 'Southeast Asia' },
  { code: 'id', speechLocale: 'id-ID', name: 'Indonesian', nativeName: 'Bahasa Indonesia', region: 'Southeast Asia' },
  { code: 'sw', speechLocale: 'sw-KE', name: 'Swahili', nativeName: 'Kiswahili', region: 'East Africa' },
  { code: 'pl', speechLocale: 'pl-PL', name: 'Polish', nativeName: 'Polski', region: 'Europe' },
  { code: 'uk', speechLocale: 'uk-UA', name: 'Ukrainian', nativeName: 'Українська', region: 'Europe' },
  { code: 'el', speechLocale: 'el-GR', name: 'Greek', nativeName: 'Ελληνικά', region: 'Europe' },
];

export const VOICE_OPTIONS: VoiceOption[] = [
  { id: 'Kore', label: 'Kore', tone: 'Warm & articulate' },
  { id: 'Zephyr', label: 'Zephyr', tone: 'Bright & encouraging' },
  { id: 'Charon', label: 'Charon', tone: 'Calm & scholarly' },
  { id: 'Puck', label: 'Puck', tone: 'Clear & conversational' },
  { id: 'Fenrir', label: 'Fenrir', tone: 'Steady & resonant' },
];

export const STUDIO_TYPES: Array<{
  id: StudioResourceType;
  label: string;
  shortLabel: string;
  description: string;
  recommendedFor: EducationRole[];
}> = [
  {
    id: 'lesson_plan',
    label: 'Lesson Plan',
    shortLabel: 'Lesson Plan',
    description: 'Timed teaching sequence with objectives, activities, and formative checks.',
    recommendedFor: ['teacher', 'professor'],
  },
  {
    id: 'quiz',
    label: 'Interactive Quiz',
    shortLabel: 'Quiz',
    description: 'Auto-gradable multiple choice and short-answer questions with step-by-step explanations.',
    recommendedFor: ['school', 'college', 'teacher'],
  },
  {
    id: 'lecture_notes',
    label: 'Lecture Notes',
    shortLabel: 'Notes',
    description: 'Structured study and lecture outline with takeaways, examples, and prompts.',
    recommendedFor: ['college', 'teacher', 'professor'],
  },
  {
    id: 'worksheet',
    label: 'Practice Worksheet',
    shortLabel: 'Worksheet',
    description: 'Scaffolded exercises from warm-up to challenge with toggleable worked solutions.',
    recommendedFor: ['school', 'teacher'],
  },
  {
    id: 'question_paper',
    label: 'Question Paper',
    shortLabel: 'Exam',
    description: 'Formal examination layout with sections, mark weights, and grading rubrics.',
    recommendedFor: ['teacher', 'professor'],
  },
  {
    id: 'research_brief',
    label: 'Research Brief',
    shortLabel: 'Research',
    description: 'Seminar framing, theoretical synthesis, open questions, and analytical prompts.',
    recommendedFor: ['college', 'professor'],
  },
];

export const ROLE_STARTER_PROMPTS: Record<EducationRole, Array<{ title: string; prompt: string; subject: string }>> = {
  school: [
    {
      title: 'Solve a quadratic equation',
      prompt: 'Explain how to solve x² - 5x + 6 = 0 step by step using factoring, and show how to check both answers.',
      subject: 'Mathematics',
    },
    {
      title: 'Understand photosynthesis simply',
      prompt: 'Explain photosynthesis step by step using a simple everyday analogy so I remember the inputs and outputs.',
      subject: 'Biology',
    },
    {
      title: 'Newton’s three laws of motion',
      prompt: 'Break down Newton’s three laws of motion with one real-life example each that makes them easy to remember.',
      subject: 'Physics',
    },
    {
      title: 'Causes of the Industrial Revolution',
      prompt: 'Explain why the Industrial Revolution started in Britain, step by step, and how it changed daily life.',
      subject: 'History',
    },
  ],
  college: [
    {
      title: 'Compare BFS and DFS in Python',
      prompt: 'Explain Breadth-First Search vs Depth-First Search step by step with clean Python implementations and Big-O complexity.',
      subject: 'Computer Science',
    },
    {
      title: 'Derive the chain rule intuition',
      prompt: 'Explain the multivariable chain rule step by step using both geometric intuition and a worked example.',
      subject: 'Mathematics',
    },
    {
      title: 'Thermodynamics: Carnot cycle',
      prompt: 'Walk through the four stages of the Carnot cycle and explain why its efficiency sets the theoretical upper bound.',
      subject: 'Engineering',
    },
    {
      title: 'Supply, demand & elasticity',
      prompt: 'Explain price elasticity of demand step by step with a numerical example showing total revenue effects.',
      subject: 'Economics & Finance',
    },
  ],
  teacher: [
    {
      title: 'Fix fraction misconceptions',
      prompt: 'Why do students often add denominators when adding fractions, and what 10-minute visual classroom activity corrects it?',
      subject: 'Mathematics',
    },
    {
      title: 'Analogies for electrical circuits',
      prompt: 'Give me three distinct classroom analogies to teach voltage, current, and resistance, including the limitations of each analogy.',
      subject: 'Physics',
    },
    {
      title: 'Differentiate a reading lesson',
      prompt: 'How can I differentiate a middle-school literary theme lesson for struggling, grade-level, and advanced readers?',
      subject: 'Languages & Literature',
    },
    {
      title: 'Design a formative exit ticket',
      prompt: 'Create a 3-question exit ticket with common wrong-answer diagnostics for a lesson on cellular respiration.',
      subject: 'Biology',
    },
  ],
  professor: [
    {
      title: 'Frame a seminar on transformers',
      prompt: 'Outline an advanced graduate seminar explaining scaled dot-product attention, gradient flow, and inductive biases in transformers.',
      subject: 'Computer Science',
    },
    {
      title: 'Prove Cauchy-Schwarz inequality',
      prompt: 'Present two rigorous proofs of the Cauchy-Schwarz inequality in inner product spaces and discuss geometric interpretations.',
      subject: 'Mathematics',
    },
    {
      title: 'Design an oral exam rubric',
      prompt: 'Draft analytical grading criteria for a university-level oral defense covering methodology, critique, and synthesis.',
      subject: 'General Academics',
    },
    {
      title: 'Compare monetary policy regimes',
      prompt: 'Synthesize the theoretical trade-offs between inflation targeting and nominal GDP targeting for an advanced macroeconomics lecture.',
      subject: 'Economics & Finance',
    },
  ],
};
