import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type {
  Difficulty,
  DifficultyFilter,
  KnowledgeCategory,
  ProgressHistory,
  QuizResult,
  ReadingTextSize,
  ThemeMode,
  TypingResult,
  UserSettings,
  WritingAnalysisResult,
  WritingTaskType,
  WritingTestResult,
} from '../types';
import { DEFAULT_SETTINGS } from './storage';

const VALID_ID_REGEX = /^[a-zA-Z0-9_-]+$/;

function sanitizeId(raw: string, fallbackPrefix = 'item'): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 128);
  if (cleaned.length > 0 && VALID_ID_REGEX.test(cleaned)) {
    return cleaned;
  }
  return `${fallbackPrefix}-${Date.now()}`;
}

function clampString(val: unknown, maxLen: number, fallback = ''): string {
  if (typeof val !== 'string') return fallback;
  const trimmed = val.slice(0, maxLen);
  return trimmed.length > 0 ? trimmed : fallback;
}

function clampInt(val: unknown, min: number, max: number, fallback = min): number {
  const num = typeof val === 'number' && Number.isFinite(val) ? Math.round(val) : fallback;
  return Math.min(max, Math.max(min, num));
}

function clampNum(val: unknown, min: number, max: number, fallback = min): number {
  const num = typeof val === 'number' && Number.isFinite(val) ? val : fallback;
  return Math.min(max, Math.max(min, num));
}

const VALID_CATEGORIES = new Set<KnowledgeCategory>([
  'spelling',
  'grammar',
  'vocabulary',
  'literature',
]);
const VALID_DIFFICULTIES = new Set<Difficulty>(['easy', 'medium', 'hard', 'expert']);
const VALID_DIFF_FILTERS = new Set<DifficultyFilter>([
  'easy',
  'medium',
  'hard',
  'expert',
  'mixed',
]);
const VALID_TASK_TYPES = new Set<WritingTaskType>([
  'paragraph',
  'essay',
  'story',
  'creative',
  'sentence-formation',
  'text-correction',
]);

function buildSettingsPayload(uid: string, settings: UserSettings) {
  const theme: ThemeMode =
    settings.theme === 'dark' || settings.theme === 'light' || settings.theme === 'system'
      ? settings.theme
      : DEFAULT_SETTINGS.theme;
  const defaultDifficulty: DifficultyFilter = VALID_DIFF_FILTERS.has(settings.defaultDifficulty)
    ? settings.defaultDifficulty
    : DEFAULT_SETTINGS.defaultDifficulty;
  const defaultTypingDuration: 1 | 2 | 5 | 10 =
    settings.defaultTypingDuration === 1 ||
    settings.defaultTypingDuration === 2 ||
    settings.defaultTypingDuration === 5 ||
    settings.defaultTypingDuration === 10
      ? settings.defaultTypingDuration
      : DEFAULT_SETTINGS.defaultTypingDuration;
  const readingTextSize: ReadingTextSize =
    settings.readingTextSize === 'base' ||
    settings.readingTextSize === 'lg' ||
    settings.readingTextSize === 'xl'
      ? settings.readingTextSize
      : DEFAULT_SETTINGS.readingTextSize;

  return {
    uid: sanitizeId(uid, 'usr'),
    theme,
    defaultDifficulty,
    defaultTypingDuration,
    readingTextSize,
    autoAdvanceMcq: Boolean(settings.autoAdvanceMcq),
    showLiveWpm: settings.showLiveWpm !== false,
    updatedAt: serverTimestamp(),
  };
}

function buildQuizPayload(uid: string, q: QuizResult) {
  const safeId = sanitizeId(q.id, 'qz');
  const category = VALID_CATEGORIES.has(q.category) ? q.category : 'spelling';
  const difficulty = VALID_DIFF_FILTERS.has(q.difficulty) ? q.difficulty : 'mixed';
  const answers = Array.isArray(q.answers) ? q.answers.slice(0, 50) : [];
  const questions = Array.isArray(q.questions) ? q.questions.slice(0, 50) : [];

  return {
    id: safeId,
    uid: sanitizeId(uid, 'usr'),
    timestamp: clampString(q.timestamp, 40, new Date().toISOString()),
    category,
    difficulty,
    totalQuestions: clampInt(q.totalQuestions, 1, 50, Math.max(1, questions.length)),
    correctCount: clampInt(q.correctCount, 0, 50, 0),
    incorrectCount: clampInt(q.incorrectCount, 0, 50, 0),
    skippedCount: clampInt(q.skippedCount, 0, 50, 0),
    scorePercentage: clampNum(q.scorePercentage, 0, 100, 0),
    accuracyPercentage: clampNum(q.accuracyPercentage, 0, 100, 0),
    timeTakenSeconds: clampInt(q.timeTakenSeconds, 0, 86400, 0),
    timed: Boolean(q.timed),
    skillLevel: clampString(q.skillLevel, 80, 'সাধারণ'),
    answers,
    questions,
    createdAt: serverTimestamp(),
  };
}

function buildTypingPayload(uid: string, t: TypingResult) {
  const safeId = sanitizeId(t.id, 'tp');
  const difficulty =
    t.difficulty === 'custom' || VALID_DIFFICULTIES.has(t.difficulty) ? t.difficulty : 'medium';

  return {
    id: safeId,
    uid: sanitizeId(uid, 'usr'),
    timestamp: clampString(t.timestamp, 40, new Date().toISOString()),
    passageId: clampString(t.passageId, 128, 'passage'),
    passageTitle: clampString(t.passageTitle, 200, 'বাংলা টাইপিং'),
    difficulty,
    durationMinutes: clampInt(t.durationMinutes, 0, 120, 2),
    timeTakenSeconds: clampInt(t.timeTakenSeconds, 0, 86400, 0),
    wpm: clampInt(t.wpm, 0, 400, 0),
    cpm: clampInt(t.cpm, 0, 3000, 0),
    accuracyPercentage: clampNum(t.accuracyPercentage, 0, 100, 0),
    correctChars: clampInt(t.correctChars, 0, 200000, 0),
    incorrectChars: clampInt(t.incorrectChars, 0, 200000, 0),
    totalTypedChars: clampInt(t.totalTypedChars, 0, 200000, 0),
    backspaceCount: clampInt(t.backspaceCount, 0, 200000, 0),
    skillLevel: clampString(t.skillLevel, 80, 'সাধারণ'),
    createdAt: serverTimestamp(),
  };
}

function sanitizeAnalysis(analysis: WritingAnalysisResult) {
  return {
    originalText: clampString(analysis.originalText, 20000, '-'),
    correctedText: clampString(analysis.correctedText, 20000, '-'),
    overallScore: clampNum(analysis.overallScore, 0, 100, 0),
    skillLevel: clampString(analysis.skillLevel, 80, 'সাধারণ'),
    subScores: {
      spelling: clampNum(analysis.subScores?.spelling, 0, 100, 0),
      grammar: clampNum(analysis.subScores?.grammar, 0, 100, 0),
      sentenceStructure: clampNum(analysis.subScores?.sentenceStructure, 0, 100, 0),
      punctuation: clampNum(analysis.subScores?.punctuation, 0, 100, 0),
      naturalness: clampNum(analysis.subScores?.naturalness, 0, 100, 0),
      clarity: clampNum(analysis.subScores?.clarity, 0, 100, 0),
      vocabulary: clampNum(analysis.subScores?.vocabulary, 0, 100, 0),
    },
    summary: clampString(analysis.summary, 4000, ''),
    issues: Array.isArray(analysis.issues) ? analysis.issues.slice(0, 100) : [],
    wordRepetitions: Array.isArray(analysis.wordRepetitions)
      ? analysis.wordRepetitions.slice(0, 50)
      : [],
    strengths: Array.isArray(analysis.strengths)
      ? analysis.strengths.slice(0, 30).map((s) => clampString(s, 300, ''))
      : [],
  };
}

function buildWritingPayload(uid: string, w: WritingTestResult) {
  const safeId = sanitizeId(w.id, 'wt');
  const difficulty = VALID_DIFFICULTIES.has(w.difficulty) ? w.difficulty : 'medium';
  const taskType = VALID_TASK_TYPES.has(w.taskType) ? w.taskType : 'paragraph';

  return {
    id: safeId,
    uid: sanitizeId(uid, 'usr'),
    timestamp: clampString(w.timestamp, 40, new Date().toISOString()),
    promptId: clampString(w.promptId, 128, 'prompt'),
    promptTitle: clampString(w.promptTitle, 200, 'বাংলা রচনা'),
    taskType,
    difficulty,
    timeTakenSeconds: clampInt(w.timeTakenSeconds, 0, 86400, 0),
    wordCount: clampInt(w.wordCount, 0, 50000, 0),
    analysis: sanitizeAnalysis(w.analysis),
    createdAt: serverTimestamp(),
  };
}

function sanitizeLastPracticeDate(val: string | null): string | null {
  if (!val) return null;
  return /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(val) ? val : null;
}

export async function ensureUserProfile(
  user: User,
  localHistory: ProgressHistory,
  localSettings: UserSettings
): Promise<void> {
  const uid = user.uid;
  const userPath = `users/${uid}`;
  const userRef = doc(db, 'users', uid);

  let exists = false;
  try {
    const snap = await getDoc(userRef);
    exists = snap.exists();
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, userPath);
  }

  const displayName = clampString(user.displayName || user.email?.split('@')[0], 120, 'User');
  const email = clampString(user.email, 200, 'user@example.com');
  const photoURL = user.photoURL ? clampString(user.photoURL, 500, '') : null;

  if (!exists) {
    try {
      await setDoc(userRef, {
        uid,
        displayName,
        email,
        photoURL,
        analysisCount: clampInt(localHistory.analysisCount, 0, 100000, 0),
        lastPracticeDate: sanitizeLastPracticeDate(localHistory.lastPracticeDate),
        streakDays: clampInt(localHistory.streakDays, 0, 36500, 0),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, userPath);
    }

    // Seed settings and any guest progress into Firestore
    const settingsPath = `users/${uid}/settings/preferences`;
    try {
      await setDoc(doc(db, 'users', uid, 'settings', 'preferences'), buildSettingsPayload(uid, localSettings));
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, settingsPath);
    }

    const batch = writeBatch(db);
    let opCount = 0;

    for (const q of localHistory.quizzes.slice(0, 30)) {
      const payload = buildQuizPayload(uid, q);
      batch.set(doc(db, 'users', uid, 'quizResults', payload.id), payload);
      opCount++;
    }
    for (const t of localHistory.typing.slice(0, 30)) {
      const payload = buildTypingPayload(uid, t);
      batch.set(doc(db, 'users', uid, 'typingResults', payload.id), payload);
      opCount++;
    }
    for (const w of localHistory.writingTests.slice(0, 20)) {
      const payload = buildWritingPayload(uid, w);
      batch.set(doc(db, 'users', uid, 'writingResults', payload.id), payload);
      opCount++;
    }

    if (opCount > 0) {
      try {
        await batch.commit();
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, `users/${uid}/migration`);
      }
    }
  } else {
    try {
      await updateDoc(userRef, {
        displayName,
        email,
        photoURL,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, userPath);
    }
  }
}

export function subscribeToUserData(
  uid: string,
  callbacks: {
    onSettings: (settings: UserSettings) => void;
    onHistory: (history: ProgressHistory) => void;
    onError: (err: Error) => void;
  }
): () => void {
  let latestMeta: Pick<ProgressHistory, 'analysisCount' | 'lastPracticeDate' | 'streakDays'> = {
    analysisCount: 0,
    lastPracticeDate: null,
    streakDays: 0,
  };
  let latestQuizzes: QuizResult[] = [];
  let latestTyping: TypingResult[] = [];
  let latestWriting: WritingTestResult[] = [];

  const emitHistory = () => {
    callbacks.onHistory({
      quizzes: latestQuizzes,
      typing: latestTyping,
      writingTests: latestWriting,
      analysisCount: latestMeta.analysisCount,
      lastPracticeDate: latestMeta.lastPracticeDate,
      streakDays: latestMeta.streakDays,
    });
  };

  const userPath = `users/${uid}`;
  const unsubUser = onSnapshot(
    doc(db, 'users', uid),
    (snap) => {
      if (snap.exists()) {
        const d = snap.data();
        latestMeta = {
          analysisCount: typeof d.analysisCount === 'number' ? d.analysisCount : 0,
          lastPracticeDate: typeof d.lastPracticeDate === 'string' ? d.lastPracticeDate : null,
          streakDays: typeof d.streakDays === 'number' ? d.streakDays : 0,
        };
        emitHistory();
      }
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, userPath);
      } catch (e) {
        callbacks.onError(e instanceof Error ? e : new Error(String(e)));
      }
    }
  );

  const settingsPath = `users/${uid}/settings/preferences`;
  const unsubSettings = onSnapshot(
    doc(db, 'users', uid, 'settings', 'preferences'),
    (snap) => {
      if (snap.exists()) {
        const d = snap.data();
        callbacks.onSettings({
          theme:
            d.theme === 'dark' || d.theme === 'light' || d.theme === 'system'
              ? d.theme
              : DEFAULT_SETTINGS.theme,
          defaultDifficulty: VALID_DIFF_FILTERS.has(d.defaultDifficulty)
            ? d.defaultDifficulty
            : DEFAULT_SETTINGS.defaultDifficulty,
          defaultTypingDuration:
            d.defaultTypingDuration === 1 ||
            d.defaultTypingDuration === 2 ||
            d.defaultTypingDuration === 5 ||
            d.defaultTypingDuration === 10
              ? d.defaultTypingDuration
              : DEFAULT_SETTINGS.defaultTypingDuration,
          readingTextSize:
            d.readingTextSize === 'base' ||
            d.readingTextSize === 'lg' ||
            d.readingTextSize === 'xl'
              ? d.readingTextSize
              : DEFAULT_SETTINGS.readingTextSize,
          autoAdvanceMcq: Boolean(d.autoAdvanceMcq),
          showLiveWpm: d.showLiveWpm !== false,
        });
      }
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, settingsPath);
      } catch (e) {
        callbacks.onError(e instanceof Error ? e : new Error(String(e)));
      }
    }
  );

  const quizPath = `users/${uid}/quizResults`;
  const unsubQuizzes = onSnapshot(
    query(collection(db, 'users', uid, 'quizResults'), where('uid', '==', uid), limit(100)),
    (snap) => {
      latestQuizzes = snap.docs
        .map((d) => d.data() as QuizResult)
        .sort((a, b) => (b.timestamp || '').localeCompare(a.timestamp || ''));
      emitHistory();
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, quizPath);
      } catch (e) {
        callbacks.onError(e instanceof Error ? e : new Error(String(e)));
      }
    }
  );

  const typingPath = `users/${uid}/typingResults`;
  const unsubTyping = onSnapshot(
    query(collection(db, 'users', uid, 'typingResults'), where('uid', '==', uid), limit(100)),
    (snap) => {
      latestTyping = snap.docs
        .map((d) => d.data() as TypingResult)
        .sort((a, b) => (b.timestamp || '').localeCompare(a.timestamp || ''));
      emitHistory();
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, typingPath);
      } catch (e) {
        callbacks.onError(e instanceof Error ? e : new Error(String(e)));
      }
    }
  );

  const writingPath = `users/${uid}/writingResults`;
  const unsubWriting = onSnapshot(
    query(collection(db, 'users', uid, 'writingResults'), where('uid', '==', uid), limit(50)),
    (snap) => {
      latestWriting = snap.docs
        .map((d) => d.data() as WritingTestResult)
        .sort((a, b) => (b.timestamp || '').localeCompare(a.timestamp || ''));
      emitHistory();
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, writingPath);
      } catch (e) {
        callbacks.onError(e instanceof Error ? e : new Error(String(e)));
      }
    }
  );

  return () => {
    unsubUser();
    unsubSettings();
    unsubQuizzes();
    unsubTyping();
    unsubWriting();
  };
}

export async function saveSettingsToFirestore(uid: string, settings: UserSettings): Promise<void> {
  const path = `users/${uid}/settings/preferences`;
  try {
    await setDoc(doc(db, 'users', uid, 'settings', 'preferences'), buildSettingsPayload(uid, settings));
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveQuizResultToFirestore(
  uid: string,
  result: QuizResult,
  updatedHistory: ProgressHistory
): Promise<void> {
  const payload = buildQuizPayload(uid, result);
  const path = `users/${uid}/quizResults/${payload.id}`;
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'users', uid, 'quizResults', payload.id), payload);
    batch.update(doc(db, 'users', uid), {
      lastPracticeDate: sanitizeLastPracticeDate(updatedHistory.lastPracticeDate),
      streakDays: clampInt(updatedHistory.streakDays, 0, 36500, 0),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function saveTypingResultToFirestore(
  uid: string,
  result: TypingResult,
  updatedHistory: ProgressHistory
): Promise<void> {
  const payload = buildTypingPayload(uid, result);
  const path = `users/${uid}/typingResults/${payload.id}`;
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'users', uid, 'typingResults', payload.id), payload);
    batch.update(doc(db, 'users', uid), {
      lastPracticeDate: sanitizeLastPracticeDate(updatedHistory.lastPracticeDate),
      streakDays: clampInt(updatedHistory.streakDays, 0, 36500, 0),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function saveWritingResultToFirestore(
  uid: string,
  result: WritingTestResult,
  updatedHistory: ProgressHistory
): Promise<void> {
  const payload = buildWritingPayload(uid, result);
  const path = `users/${uid}/writingResults/${payload.id}`;
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'users', uid, 'writingResults', payload.id), payload);
    batch.update(doc(db, 'users', uid), {
      lastPracticeDate: sanitizeLastPracticeDate(updatedHistory.lastPracticeDate),
      streakDays: clampInt(updatedHistory.streakDays, 0, 36500, 0),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function recordAnalysisInFirestore(
  uid: string,
  updatedHistory: ProgressHistory
): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      analysisCount: clampInt(updatedHistory.analysisCount, 0, 100000, 0),
      lastPracticeDate: sanitizeLastPracticeDate(updatedHistory.lastPracticeDate),
      streakDays: clampInt(updatedHistory.streakDays, 0, 36500, 0),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function clearHistoryInFirestore(uid: string): Promise<void> {
  const collectionsToClear = ['quizResults', 'typingResults', 'writingResults'] as const;
  try {
    const batch = writeBatch(db);
    let ops = 0;

    for (const colName of collectionsToClear) {
      const snap = await getDocs(
        query(collection(db, 'users', uid, colName), where('uid', '==', uid), limit(100))
      );
      for (const docSnap of snap.docs) {
        batch.delete(docSnap.ref);
        ops++;
        if (ops >= 450) break;
      }
    }

    batch.update(doc(db, 'users', uid), {
      analysisCount: 0,
      lastPracticeDate: null,
      streakDays: 0,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `users/${uid}/history`);
  }
}
