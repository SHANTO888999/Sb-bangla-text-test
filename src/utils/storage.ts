import type {
  DifficultyFilter,
  KnowledgeCategory,
  ProgressHistory,
  QuizResult,
  TypingResult,
  UserSettings,
  WritingTestResult,
} from '../types';

const HISTORY_KEY = 'banglaskill_history_v1';
const SETTINGS_KEY = 'banglaskill_settings_v1';

export const DEFAULT_SETTINGS: UserSettings = {
  theme: 'light',
  defaultDifficulty: 'medium',
  defaultTypingDuration: 2,
  readingTextSize: 'base',
  autoAdvanceMcq: false,
  showLiveWpm: true,
};

export const DEFAULT_HISTORY: ProgressHistory = {
  quizzes: [],
  typing: [],
  writingTests: [],
  analysisCount: 0,
  lastPracticeDate: null,
  streakDays: 0,
};

export function loadSettings(): UserSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<UserSettings>;
    return {
      theme:
        parsed.theme === 'dark' || parsed.theme === 'light' || parsed.theme === 'system'
          ? parsed.theme
          : DEFAULT_SETTINGS.theme,
      defaultDifficulty: isValidDifficultyFilter(parsed.defaultDifficulty)
        ? parsed.defaultDifficulty
        : DEFAULT_SETTINGS.defaultDifficulty,
      defaultTypingDuration:
        parsed.defaultTypingDuration === 1 ||
        parsed.defaultTypingDuration === 2 ||
        parsed.defaultTypingDuration === 5 ||
        parsed.defaultTypingDuration === 10
          ? parsed.defaultTypingDuration
          : DEFAULT_SETTINGS.defaultTypingDuration,
      readingTextSize:
        parsed.readingTextSize === 'base' ||
        parsed.readingTextSize === 'lg' ||
        parsed.readingTextSize === 'xl'
          ? parsed.readingTextSize
          : DEFAULT_SETTINGS.readingTextSize,
      autoAdvanceMcq: Boolean(parsed.autoAdvanceMcq),
      showLiveWpm: parsed.showLiveWpm !== false,
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

function isValidDifficultyFilter(val: unknown): val is DifficultyFilter {
  return val === 'easy' || val === 'medium' || val === 'hard' || val === 'expert' || val === 'mixed';
}

export function saveSettings(settings: UserSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export function applyThemeToDocument(theme: UserSettings['theme']): void {
  const root = document.documentElement;
  const prefersDark = window.matchMedia?.('(prefers-color-scheme: dark)').matches;
  const shouldUseDark = theme === 'dark' || (theme === 'system' && prefersDark);
  if (shouldUseDark) {
    root.classList.add('dark');
  } else {
    root.classList.remove('dark');
  }
}

export function loadHistory(): ProgressHistory {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    if (!raw) return DEFAULT_HISTORY;
    const parsed = JSON.parse(raw) as Partial<ProgressHistory>;
    return {
      quizzes: Array.isArray(parsed.quizzes) ? parsed.quizzes : [],
      typing: Array.isArray(parsed.typing) ? parsed.typing : [],
      writingTests: Array.isArray(parsed.writingTests) ? parsed.writingTests : [],
      analysisCount: typeof parsed.analysisCount === 'number' ? parsed.analysisCount : 0,
      lastPracticeDate: typeof parsed.lastPracticeDate === 'string' ? parsed.lastPracticeDate : null,
      streakDays: typeof parsed.streakDays === 'number' ? parsed.streakDays : 0,
    };
  } catch {
    return DEFAULT_HISTORY;
  }
}

function saveHistory(history: ProgressHistory): void {
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(history));
  } catch {
    // Ignore storage errors
  }
}

function getTodayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function updatePracticeStreak(history: ProgressHistory): ProgressHistory {
  const today = getTodayIsoDate();
  if (history.lastPracticeDate === today) {
    return history;
  }
  if (!history.lastPracticeDate) {
    return { ...history, lastPracticeDate: today, streakDays: 1 };
  }
  const prev = new Date(history.lastPracticeDate + 'T00:00:00');
  const curr = new Date(today + 'T00:00:00');
  const diffDays = Math.round((curr.getTime() - prev.getTime()) / (1000 * 60 * 60 * 24));
  const nextStreak = diffDays === 1 ? history.streakDays + 1 : 1;
  return {
    ...history,
    lastPracticeDate: today,
    streakDays: nextStreak,
  };
}

export function recordQuizResult(result: QuizResult): ProgressHistory {
  const current = loadHistory();
  const updated = updatePracticeStreak({
    ...current,
    quizzes: [result, ...current.quizzes].slice(0, 100),
  });
  saveHistory(updated);
  return updated;
}

export function recordTypingResult(result: TypingResult): ProgressHistory {
  const current = loadHistory();
  const updated = updatePracticeStreak({
    ...current,
    typing: [result, ...current.typing].slice(0, 100),
  });
  saveHistory(updated);
  return updated;
}

export function recordWritingTestResult(result: WritingTestResult): ProgressHistory {
  const current = loadHistory();
  const updated = updatePracticeStreak({
    ...current,
    writingTests: [result, ...current.writingTests].slice(0, 50),
  });
  saveHistory(updated);
  return updated;
}

export function recordWritingAnalysis(): ProgressHistory {
  const current = loadHistory();
  const updated = updatePracticeStreak({
    ...current,
    analysisCount: current.analysisCount + 1,
  });
  saveHistory(updated);
  return updated;
}

export function clearAllProgress(): ProgressHistory {
  saveHistory(DEFAULT_HISTORY);
  return DEFAULT_HISTORY;
}

export interface SkillSummary {
  key: 'typing' | KnowledgeCategory | 'writing';
  labelBn: string;
  labelEn: string;
  score: number | null;
  attempts: number;
}

export interface DashboardMetrics {
  overallScore: number | null;
  bestWpm: number | null;
  avgAccuracy: number | null;
  totalTestsCompleted: number;
  todayCount: number;
  streakDays: number;
  strongestSkill: SkillSummary | null;
  weakestSkill: SkillSummary | null;
  skillBreakdown: SkillSummary[];
}

export function computeDashboardMetrics(history: ProgressHistory): DashboardMetrics {
  const today = getTodayIsoDate();

  const categoryAvg = (cat: KnowledgeCategory): { score: number | null; attempts: number } => {
    const items = history.quizzes.filter((q) => q.category === cat);
    if (items.length === 0) return { score: null, attempts: 0 };
    const avg = Math.round(items.reduce((acc, q) => acc + q.scorePercentage, 0) / items.length);
    return { score: avg, attempts: items.length };
  };

  const typingAvg = (): { score: number | null; attempts: number } => {
    if (history.typing.length === 0) return { score: null, attempts: 0 };
    // Combine accuracy (60%) and normalized WPM (target 50 WPM = 100) (40%)
    const avg = Math.round(
      history.typing.reduce((acc, t) => {
        const wpmScore = Math.min(100, Math.round((t.wpm / 50) * 100));
        return acc + t.accuracyPercentage * 0.6 + wpmScore * 0.4;
      }, 0) / history.typing.length
    );
    return { score: avg, attempts: history.typing.length };
  };

  const writingAvg = (): { score: number | null; attempts: number } => {
    if (history.writingTests.length === 0) return { score: null, attempts: 0 };
    const avg = Math.round(
      history.writingTests.reduce((acc, w) => acc + w.analysis.overallScore, 0) /
        history.writingTests.length
    );
    return { score: avg, attempts: history.writingTests.length };
  };

  const sp = categoryAvg('spelling');
  const gr = categoryAvg('grammar');
  const vc = categoryAvg('vocabulary');
  const lt = categoryAvg('literature');
  const tp = typingAvg();
  const wr = writingAvg();

  const skillBreakdown: SkillSummary[] = [
    { key: 'typing', labelBn: 'বাংলা টাইপিং', labelEn: 'Typing', ...tp },
    { key: 'spelling', labelBn: 'বানান পরীক্ষা', labelEn: 'Spelling', ...sp },
    { key: 'grammar', labelBn: 'ব্যাকরণ', labelEn: 'Grammar', ...gr },
    { key: 'vocabulary', labelBn: 'শব্দভান্ডার', labelEn: 'Vocabulary', ...vc },
    { key: 'literature', labelBn: 'সাহিত্য ও ভাষাজ্ঞান', labelEn: 'Literature', ...lt },
    { key: 'writing', labelBn: 'বাংলা রচনা ও লেখা', labelEn: 'Writing', ...wr },
  ];

  const activeSkills = skillBreakdown.filter((s) => s.score !== null) as Array<
    SkillSummary & { score: number }
  >;

  const overallScore =
    activeSkills.length > 0
      ? Math.round(activeSkills.reduce((acc, s) => acc + s.score, 0) / activeSkills.length)
      : null;

  const sorted = [...activeSkills].sort((a, b) => b.score - a.score);
  const strongestSkill = sorted.length > 0 ? sorted[0] : null;
  const weakestSkill = sorted.length > 1 ? sorted[sorted.length - 1] : sorted.length === 1 ? sorted[0] : null;

  const bestWpm =
    history.typing.length > 0
      ? Math.max(...history.typing.map((t) => t.wpm))
      : null;

  const accuracySamples = [
    ...history.quizzes.map((q) => q.accuracyPercentage),
    ...history.typing.map((t) => t.accuracyPercentage),
  ];
  const avgAccuracy =
    accuracySamples.length > 0
      ? Math.round(accuracySamples.reduce((a, b) => a + b, 0) / accuracySamples.length)
      : null;

  const isToday = (iso: string) => iso.slice(0, 10) === today;
  const todayCount =
    history.quizzes.filter((q) => isToday(q.timestamp)).length +
    history.typing.filter((t) => isToday(t.timestamp)).length +
    history.writingTests.filter((w) => isToday(w.timestamp)).length;

  const totalTestsCompleted =
    history.quizzes.length + history.typing.length + history.writingTests.length;

  return {
    overallScore,
    bestWpm,
    avgAccuracy,
    totalTestsCompleted,
    todayCount,
    streakDays: history.streakDays,
    strongestSkill,
    weakestSkill,
    skillBreakdown,
  };
}
