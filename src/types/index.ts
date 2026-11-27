export type NavSection =
  | 'home'
  | 'typing'
  | 'spelling'
  | 'grammar'
  | 'vocabulary'
  | 'literature'
  | 'writing-test'
  | 'writing-analysis'
  | 'progress'
  | 'settings';

export type Difficulty = 'easy' | 'medium' | 'hard' | 'expert';
export type DifficultyFilter = Difficulty | 'mixed';

export type KnowledgeCategory = 'spelling' | 'grammar' | 'vocabulary' | 'literature';

export type QuestionFormat = 'mcq' | 'written';

export interface Question {
  id: string;
  category: KnowledgeCategory;
  subCategory: string;
  difficulty: Difficulty;
  format: QuestionFormat;
  prompt: string;
  contextText?: string;
  options?: string[];
  correctAnswer: string;
  acceptedAnswers?: string[];
  explanation: string;
}

export interface TypingPassage {
  id: string;
  title: string;
  topic: string;
  difficulty: Difficulty;
  text: string;
}

export type WritingTaskType =
  | 'paragraph'
  | 'essay'
  | 'story'
  | 'creative'
  | 'sentence-formation'
  | 'text-correction';

export interface WritingPrompt {
  id: string;
  taskType: WritingTaskType;
  taskTypeLabelBn: string;
  title: string;
  prompt: string;
  difficulty: Difficulty;
  suggestedWords: string;
  sourceText?: string;
  keywords?: string[];
  guidance: string;
}

export interface QuizAnswerRecord {
  questionId: string;
  userAnswer: string;
  isCorrect: boolean;
  isSkipped: boolean;
}

export interface QuizResult {
  id: string;
  timestamp: string;
  category: KnowledgeCategory;
  difficulty: DifficultyFilter;
  totalQuestions: number;
  correctCount: number;
  incorrectCount: number;
  skippedCount: number;
  scorePercentage: number;
  accuracyPercentage: number;
  timeTakenSeconds: number;
  timed: boolean;
  skillLevel: string;
  answers: QuizAnswerRecord[];
  questions: Question[];
}

export interface TypingResult {
  id: string;
  timestamp: string;
  passageId: string;
  passageTitle: string;
  difficulty: Difficulty | 'custom';
  durationMinutes: number;
  timeTakenSeconds: number;
  wpm: number;
  cpm: number;
  accuracyPercentage: number;
  correctChars: number;
  incorrectChars: number;
  totalTypedChars: number;
  backspaceCount: number;
  skillLevel: string;
}

export interface WritingIssue {
  original: string;
  suggestion: string;
  category:
    | 'spelling'
    | 'grammar'
    | 'structure'
    | 'repetition'
    | 'punctuation'
    | 'naturalness'
    | 'clarity'
    | 'vocabulary';
  certainty: 'definite' | 'contextual_suggestion';
  explanation: string;
}

export interface WordRepetition {
  word: string;
  count: number;
  note: string;
}

export interface WritingAnalysisSubScores {
  spelling: number;
  grammar: number;
  sentenceStructure: number;
  punctuation: number;
  naturalness: number;
  clarity: number;
  vocabulary: number;
}

export interface WritingAnalysisResult {
  originalText: string;
  correctedText: string;
  overallScore: number;
  skillLevel: string;
  subScores: WritingAnalysisSubScores;
  summary: string;
  issues: WritingIssue[];
  wordRepetitions: WordRepetition[];
  strengths: string[];
}

export interface WritingTestResult {
  id: string;
  timestamp: string;
  promptId: string;
  promptTitle: string;
  taskType: WritingTaskType;
  difficulty: Difficulty;
  timeTakenSeconds: number;
  wordCount: number;
  analysis: WritingAnalysisResult;
}

export type ThemeMode = 'light' | 'dark' | 'system';
export type ReadingTextSize = 'base' | 'lg' | 'xl';

export interface UserSettings {
  theme: ThemeMode;
  defaultDifficulty: DifficultyFilter;
  defaultTypingDuration: 1 | 2 | 5 | 10;
  readingTextSize: ReadingTextSize;
  autoAdvanceMcq: boolean;
  showLiveWpm: boolean;
}

export interface ProgressHistory {
  quizzes: QuizResult[];
  typing: TypingResult[];
  writingTests: WritingTestResult[];
  analysisCount: number;
  lastPracticeDate: string | null;
  streakDays: number;
}
