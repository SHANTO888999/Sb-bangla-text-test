import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Clock,
  FileText,
  Keyboard,
  RotateCcw,
  Shuffle,
} from 'lucide-react';
import type { Difficulty, TypingPassage, TypingResult, UserSettings } from '../types';
import { TYPING_PASSAGES } from '../data/typingPassages';
import {
  DIFFICULTY_LABELS,
  formatDuration,
  getReadingSizeClass,
  getTypingSkillLevel,
} from '../utils/testHelpers';

interface TypingTestViewProps {
  settings: UserSettings;
  onSaveResult: (result: TypingResult) => void;
}

type DurationOption = 1 | 2 | 5 | 10 | 0; // 0 = Unlimited

const graphemeSegmenter =
  typeof Intl !== 'undefined' && 'Segmenter' in Intl
    ? new Intl.Segmenter('bn', { granularity: 'grapheme' })
    : null;

function splitGraphemes(text: string): string[] {
  const nfc = text.normalize('NFC');
  if (graphemeSegmenter) {
    return Array.from(graphemeSegmenter.segment(nfc), (s) => s.segment);
  }
  return Array.from(nfc);
}

function pickUnusedPassage(
  difficulty: Difficulty | 'all',
  usedIds: Set<string>,
  excludeId?: string
): TypingPassage {
  const pool =
    difficulty === 'all'
      ? TYPING_PASSAGES
      : TYPING_PASSAGES.filter((p) => p.difficulty === difficulty);

  let available = pool.filter((p) => !usedIds.has(p.id) && p.id !== excludeId);
  if (available.length === 0) {
    // Reset used tracking for this difficulty pool once all passages have been seen
    pool.forEach((p) => usedIds.delete(p.id));
    available = pool.filter((p) => p.id !== excludeId);
    if (available.length === 0) {
      available = pool;
    }
  }
  const picked = available[Math.floor(Math.random() * available.length)];
  usedIds.add(picked.id);
  return picked;
}

export function TypingTestView({ settings, onSaveResult }: TypingTestViewProps) {
  const [durationMinutes, setDurationMinutes] = useState<DurationOption>(
    settings.defaultTypingDuration
  );
  const [difficultyFilter, setDifficultyFilter] = useState<Difficulty | 'all'>('all');

  const usedPassageIdsRef = useRef<Set<string>>(new Set());
  const [passageMeta, setPassageMeta] = useState<{
    id: string;
    title: string;
    difficulty: Difficulty | 'custom';
    isCustom: boolean;
  }>(() => {
    const initial = pickUnusedPassage('all', usedPassageIdsRef.current);
    return {
      id: initial.id,
      title: initial.title,
      difficulty: initial.difficulty,
      isCustom: false,
    };
  });

  const [streamText, setStreamText] = useState<string>(() => {
    const first = TYPING_PASSAGES.find((p) => p.id === passageMeta.id) ?? TYPING_PASSAGES[0];
    // Preload two distinct paragraphs so the screen looks rich and continuous immediately
    const second = pickUnusedPassage('all', usedPassageIdsRef.current, first.id);
    return `${first.text} ${second.text}`;
  });

  const [customMode, setCustomMode] = useState(false);
  const [customInputText, setCustomInputText] = useState('');
  const [customTitle, setCustomTitle] = useState('কাস্টম পাঠ্য');

  const [typedText, setTypedText] = useState('');
  const [status, setStatus] = useState<'idle' | 'running' | 'completed'>('idle');
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(0);
  const [backspaceCount, setBackspaceCount] = useState(0);
  const [totalMistakeEvents, setTotalMistakeEvents] = useState(0);
  const [result, setResult] = useState<TypingResult | null>(null);

  const [inputFocused, setInputFocused] = useState(false);
  const [viewportHeight, setViewportHeight] = useState<number>(() =>
    typeof window !== 'undefined' ? window.visualViewport?.height ?? window.innerHeight : 800
  );

  const stageRef = useRef<HTMLElement | null>(null);
  const refScrollBoxRef = useRef<HTMLDivElement | null>(null);
  const activeWordRef = useRef<HTMLSpanElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const isComposingRef = useRef(false);
  const startTimeRef = useRef<number | null>(null);
  const prevTypedWordsRef = useRef<string[]>([]);

  const targetWords = useMemo(
    () => streamText.normalize('NFC').trim().split(/\s+/),
    [streamText]
  );

  const typedWords = useMemo(() => {
    const normalized = typedText.normalize('NFC').replace(/^\s+/, '').replace(/\s+/g, ' ');
    if (!normalized) return [''];
    return normalized.split(' ');
  }, [typedText]);

  const activeWordIdx = Math.max(0, typedWords.length - 1);

  // Continuously append fresh, non-repeating Bengali paragraphs so text never runs out
  useEffect(() => {
    if (passageMeta.isCustom) return;
    if (targetWords.length - activeWordIdx <= 18) {
      const nextP = pickUnusedPassage(difficultyFilter, usedPassageIdsRef.current);
      setStreamText((prev) => `${prev} ${nextP.text}`);
    }
  }, [activeWordIdx, targetWords.length, passageMeta.isCustom, difficultyFilter]);

  // Word-aligned character accuracy & counts
  const stats = useMemo(() => {
    let correctChars = 0;
    let incorrectChars = 0;
    let totalTypedChars = 0;

    const completedCount = Math.min(activeWordIdx, targetWords.length);
    for (let w = 0; w < completedCount; w++) {
      const tWord = targetWords[w];
      const uWord = typedWords[w] ?? '';
      const tGraphemes = splitGraphemes(tWord);
      const uGraphemes = splitGraphemes(uWord);
      const maxLen = Math.max(tGraphemes.length, uGraphemes.length);

      for (let g = 0; g < uGraphemes.length; g++) {
        totalTypedChars += uGraphemes[g].length;
        if (g < tGraphemes.length && uGraphemes[g] === tGraphemes[g]) {
          correctChars += uGraphemes[g].length;
        } else {
          incorrectChars += uGraphemes[g].length;
        }
      }
      if (uGraphemes.length < tGraphemes.length) {
        for (let g = uGraphemes.length; g < maxLen; g++) {
          incorrectChars += tGraphemes[g].length;
        }
      }
      // Count matching space separator
      correctChars += 1;
      totalTypedChars += 1;
    }

    // Current active word progress
    if (activeWordIdx < targetWords.length) {
      const tActive = splitGraphemes(targetWords[activeWordIdx]);
      const uActive = splitGraphemes(typedWords[activeWordIdx] ?? '');
      for (let g = 0; g < uActive.length; g++) {
        totalTypedChars += uActive[g].length;
        if (g < tActive.length && uActive[g] === tActive[g]) {
          correctChars += uActive[g].length;
        } else if (
          g === uActive.length - 1 &&
          g < tActive.length &&
          tActive[g].startsWith(uActive[g])
        ) {
          // Currently composing a valid Bengali syllable prefix
          correctChars += uActive[g].length;
        } else {
          incorrectChars += uActive[g].length;
        }
      }
    }

    const totalComparisons = correctChars + incorrectChars;
    const accuracy =
      totalComparisons > 0 ? Math.round((correctChars / totalComparisons) * 100) : 100;

    return {
      correctChars,
      incorrectChars,
      totalTypedChars,
      accuracy,
    };
  }, [targetWords, typedWords, activeWordIdx]);

  const liveSpeed = useMemo(() => {
    if (status === 'idle' || stats.totalTypedChars === 0) {
      return { wpm: 0, cpm: 0 };
    }
    const mins = Math.max(elapsedSeconds / 60, 1 / 60);
    const cpm = Math.round(stats.correctChars / mins);
    const wpm = Math.round(stats.correctChars / 5 / mins);
    return { wpm, cpm };
  }, [status, stats.correctChars, stats.totalTypedChars, elapsedSeconds]);

  useEffect(() => {
    const updateViewport = () => {
      const h = window.visualViewport?.height ?? window.innerHeight;
      setViewportHeight(h);
    };
    updateViewport();
    const vv = window.visualViewport;
    if (vv) {
      vv.addEventListener('resize', updateViewport);
      vv.addEventListener('scroll', updateViewport);
    }
    window.addEventListener('resize', updateViewport);
    return () => {
      if (vv) {
        vv.removeEventListener('resize', updateViewport);
        vv.removeEventListener('scroll', updateViewport);
      }
      window.removeEventListener('resize', updateViewport);
    };
  }, []);

  // Keep active word centered comfortably inside the passage box
  useEffect(() => {
    const container = refScrollBoxRef.current;
    const activeEl = activeWordRef.current;
    if (!container || !activeEl) return;

    const containerRect = container.getBoundingClientRect();
    const activeRect = activeEl.getBoundingClientRect();
    const offsetInside = activeRect.top - containerRect.top + container.scrollTop;
    const targetScroll = Math.max(0, offsetInside - container.clientHeight * 0.34);

    container.scrollTo({
      top: targetScroll,
      behavior: 'auto',
    });
  }, [activeWordIdx, viewportHeight]);

  const alignStageInViewport = useCallback(() => {
    if (!stageRef.current) return;
    stageRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, []);

  const focusTypingInput = useCallback(() => {
    textareaRef.current?.focus({ preventScroll: true });
    alignStageInViewport();
    window.setTimeout(alignStageInViewport, 220);
  }, [alignStageInViewport]);

  const handleInputFocus = () => {
    setInputFocused(true);
    alignStageInViewport();
    window.setTimeout(alignStageInViewport, 220);
  };

  const finalizeTest = useCallback(() => {
    if (status === 'completed') return;
    const totalSecondsAllowed = durationMinutes > 0 ? durationMinutes * 60 : elapsedSeconds;
    const actualElapsed =
      startTimeRef.current !== null
        ? Math.max(
            1,
            durationMinutes > 0
              ? Math.min(totalSecondsAllowed, Math.round((Date.now() - startTimeRef.current) / 1000))
              : Math.round((Date.now() - startTimeRef.current) / 1000)
          )
        : Math.max(1, elapsedSeconds);

    const mins = Math.max(actualElapsed / 60, 1 / 60);
    const cpm = Math.round(stats.correctChars / mins);
    const wpm = Math.round(stats.correctChars / 5 / mins);
    const skill = getTypingSkillLevel(wpm, stats.accuracy);

    const finalResult: TypingResult = {
      id: `tp-${Date.now()}`,
      timestamp: new Date().toISOString(),
      passageId: passageMeta.id,
      passageTitle: passageMeta.title,
      difficulty: passageMeta.difficulty,
      durationMinutes: durationMinutes === 0 ? Math.max(1, Math.round(actualElapsed / 60)) : durationMinutes,
      timeTakenSeconds: actualElapsed,
      wpm,
      cpm,
      accuracyPercentage: stats.accuracy,
      correctChars: stats.correctChars,
      incorrectChars: stats.incorrectChars,
      totalTypedChars: stats.totalTypedChars,
      backspaceCount,
      skillLevel: `${skill.bn} (${skill.en})`,
    };

    setStatus('completed');
    setInputFocused(false);
    setResult(finalResult);
    onSaveResult(finalResult);
  }, [
    status,
    durationMinutes,
    elapsedSeconds,
    stats,
    passageMeta,
    backspaceCount,
    onSaveResult,
  ]);

  useEffect(() => {
    if (status !== 'running') return;
    const timer = window.setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [status]);

  useEffect(() => {
    if (status === 'running' && durationMinutes > 0 && elapsedSeconds >= durationMinutes * 60) {
      finalizeTest();
    }
  }, [status, durationMinutes, elapsedSeconds, finalizeTest]);

  // Reset WITHOUT opening the mobile keyboard prematurely
  const resetSessionOnly = useCallback(() => {
    setTypedText('');
    setStatus('idle');
    setElapsedSeconds(0);
    setBackspaceCount(0);
    setTotalMistakeEvents(0);
    setResult(null);
    startTimeRef.current = null;
    prevTypedWordsRef.current = [];
    if (refScrollBoxRef.current) {
      refScrollBoxRef.current.scrollTop = 0;
    }
  }, []);

  const loadNewStream = useCallback(
    (diff: Difficulty | 'all' = difficultyFilter) => {
      const first = pickUnusedPassage(diff, usedPassageIdsRef.current, passageMeta.id);
      const second = pickUnusedPassage(diff, usedPassageIdsRef.current, first.id);
      setPassageMeta({
        id: first.id,
        title: first.title,
        difficulty: first.difficulty,
        isCustom: false,
      });
      setStreamText(`${first.text} ${second.text}`);
      setCustomMode(false);
      resetSessionOnly();
    },
    [difficultyFilter, passageMeta.id, resetSessionOnly]
  );

  const handleSelectDuration = (mins: DurationOption) => {
    setDurationMinutes(mins);
    resetSessionOnly();
  };

  const handleSelectDifficulty = (lvl: Difficulty | 'all') => {
    setDifficultyFilter(lvl);
    loadNewStream(lvl);
  };

  const applyCustomPassage = () => {
    const cleaned = customInputText.trim().replace(/\s+/g, ' ');
    if (cleaned.length < 15) return;
    setPassageMeta({
      id: `custom-${Date.now()}`,
      title: customTitle.trim() || 'কাস্টম পাঠ্য',
      difficulty: 'custom',
      isCustom: true,
    });
    setStreamText(cleaned);
    setCustomMode(false);
    resetSessionOnly();
  };

  const handleTextChange = (nextVal: string) => {
    if (status === 'completed') return;
    if (status === 'idle' && nextVal.trim().length > 0) {
      setStatus('running');
      startTimeRef.current = Date.now();
    }

    // Track completed word error events cleanly
    const nextWords = nextVal.normalize('NFC').replace(/^\s+/, '').replace(/\s+/g, ' ').split(' ');
    if (!isComposingRef.current && nextWords.length > prevTypedWordsRef.current.length) {
      const finishedIdx = nextWords.length - 2;
      if (
        finishedIdx >= 0 &&
        finishedIdx < targetWords.length &&
        nextWords[finishedIdx] !== targetWords[finishedIdx]
      ) {
        setTotalMistakeEvents((m) => m + 1);
      }
    }
    prevTypedWordsRef.current = nextWords;
    setTypedText(nextVal);

    if (
      passageMeta.isCustom &&
      !isComposingRef.current &&
      nextWords.length >= targetWords.length &&
      (nextWords[targetWords.length - 1]?.length ?? 0) >=
        (targetWords[targetWords.length - 1]?.length ?? 0)
    ) {
      finalizeTest();
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Backspace' && status === 'running') {
      setBackspaceCount((b) => b + 1);
    }
  };

  const timeDisplay =
    durationMinutes === 0
      ? formatDuration(elapsedSeconds)
      : formatDuration(Math.max(0, durationMinutes * 60 - elapsedSeconds));

  const isCompactKeyboardOpen = inputFocused && viewportHeight < 560;
  const singleBoxHeight = isCompactKeyboardOpen
    ? Math.max(155, Math.min(285, viewportHeight - 130))
    : 270;

  const readingClass = getReadingSizeClass(settings.readingTextSize);

  return (
    <div className="space-y-4">
      {/* Configuration Toolbar — always stays freely selectable before typing starts */}
      {status !== 'completed' && !isCompactKeyboardOpen && (
        <section className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 space-y-3">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            {/* Time Selection */}
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400 font-bengali">
                সময়:
              </span>
              <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800">
                {([1, 2, 5, 10, 0] as const).map((mins) => {
                  const active = durationMinutes === mins;
                  return (
                    <button
                      key={mins}
                      type="button"
                      onClick={() => handleSelectDuration(mins)}
                      className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap font-bengali ${
                        active
                          ? 'bg-emerald-700 text-white'
                          : 'text-slate-700 dark:text-slate-300 hover:bg-white/70 dark:hover:bg-slate-700'
                      }`}
                    >
                      {mins === 0 ? 'উন্মুক্ত' : `${mins} মি.`}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Difficulty Selection */}
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400 font-bengali">
                স্তর:
              </span>
              <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800">
                {(['all', 'easy', 'medium', 'hard', 'expert'] as const).map((lvl) => {
                  const active = difficultyFilter === lvl;
                  return (
                    <button
                      key={lvl}
                      type="button"
                      onClick={() => handleSelectDifficulty(lvl)}
                      className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap font-bengali ${
                        active
                          ? 'bg-emerald-700 text-white'
                          : 'text-slate-700 dark:text-slate-300 hover:bg-white/70 dark:hover:bg-slate-700'
                      }`}
                    >
                      {lvl === 'all' ? 'সব' : DIFFICULTY_LABELS[lvl].bn}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Passage Switch / Custom */}
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => loadNewStream(difficultyFilter)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap font-bengali"
              >
                <Shuffle className="w-3.5 h-3.5" />
                <span>নতুন লেখা</span>
              </button>
              <button
                type="button"
                onClick={() => setCustomMode((v) => !v)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium whitespace-nowrap font-bengali ${
                  customMode
                    ? 'border-emerald-600 bg-emerald-50 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                    : 'border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200'
                }`}
              >
                <FileText className="w-3.5 h-3.5" />
                <span>কাস্টম</span>
              </button>
            </div>
          </div>

          {customMode && (
            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <input
                  type="text"
                  value={customTitle}
                  onChange={(e) => setCustomTitle(e.target.value)}
                  className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-bengali focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  placeholder="শিরোনাম"
                />
                <textarea
                  rows={2}
                  value={customInputText}
                  onChange={(e) => setCustomInputText(e.target.value)}
                  className="sm:col-span-2 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-bengali focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  placeholder="বাংলা পাঠ্য পেস্ট করুন (ন্যূনতম ১৫ অক্ষর)..."
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setCustomMode(false)}
                  className="px-3 py-1.5 text-xs text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 font-bengali"
                >
                  বাতিল
                </button>
                <button
                  type="button"
                  disabled={customInputText.trim().length < 15}
                  onClick={applyCustomPassage}
                  className="px-3.5 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 disabled:opacity-40 text-white text-xs font-medium font-bengali"
                >
                  প্রয়োগ করুন
                </button>
              </div>
            </div>
          )}
        </section>
      )}

      {status === 'completed' && result ? (
        <section className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 sm:p-8 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-5">
            <div>
              <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-slate-100 font-bengali">
                {result.passageTitle}
              </h2>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 font-bengali">
                {result.skillLevel} · সময়: {formatDuration(result.timeTakenSeconds)}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={resetSessionOnly}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-medium whitespace-nowrap font-bengali"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>আবার</span>
              </button>
              <button
                type="button"
                onClick={() => loadNewStream(difficultyFilter)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap font-bengali"
              >
                <Shuffle className="w-3.5 h-3.5" />
                <span>নতুন লেখা</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            <div className="p-4 rounded-lg bg-slate-50 dark:bg-slate-800/60">
              <p className="text-xs text-slate-500 dark:text-slate-400">WPM</p>
              <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                {result.wpm}
              </p>
            </div>
            <div className="p-4 rounded-lg bg-slate-50 dark:bg-slate-800/60">
              <p className="text-xs text-slate-500 dark:text-slate-400">CPM</p>
              <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                {result.cpm}
              </p>
            </div>
            <div className="p-4 rounded-lg bg-slate-50 dark:bg-slate-800/60">
              <p className="text-xs text-slate-500 dark:text-slate-400 font-bengali">নির্ভুলতা</p>
              <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                {result.accuracyPercentage}%
              </p>
            </div>
            <div className="p-4 rounded-lg bg-slate-50 dark:bg-slate-800/60">
              <p className="text-xs text-slate-500 dark:text-slate-400 font-bengali">সঠিক অক্ষর</p>
              <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                {result.correctChars}
              </p>
            </div>
            <div className="p-4 rounded-lg bg-slate-50 dark:bg-slate-800/60">
              <p className="text-xs text-slate-500 dark:text-slate-400 font-bengali">ভুল অক্ষর</p>
              <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-rose-600 dark:text-rose-400">
                {result.incorrectChars}
              </p>
            </div>
            <div className="p-4 rounded-lg bg-slate-50 dark:bg-slate-800/60">
              <p className="text-xs text-slate-500 dark:text-slate-400 font-bengali">ভুল শব্দ / ব্যাকস্পেস</p>
              <p className="mt-1 text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                {totalMistakeEvents} / {result.backspaceCount}
              </p>
            </div>
          </div>
        </section>
      ) : (
        <section
          ref={stageRef}
          onClick={focusTypingInput}
          className={`scroll-mt-16 relative rounded-xl bg-white dark:bg-slate-900 border transition-colors overflow-hidden cursor-text ${
            inputFocused
              ? 'border-emerald-600 ring-1 ring-emerald-600/30'
              : 'border-slate-200 dark:border-slate-800'
          }`}
        >
          {/* Compact Live Metrics Header */}
          <div
            onClick={(e) => e.stopPropagation()}
            className="px-4 py-2.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900 flex flex-wrap items-center justify-between gap-2 cursor-default"
          >
            <div className="flex items-center gap-3 sm:gap-5 text-xs sm:text-sm font-mono tabular-nums">
              <span className="inline-flex items-center gap-1.5 font-semibold text-slate-900 dark:text-slate-100">
                <Clock className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
                <span>{timeDisplay}</span>
              </span>
              {(settings.showLiveWpm || status === 'idle') && (
                <>
                  <span className="text-slate-700 dark:text-slate-200">
                    {liveSpeed.wpm} <span className="text-xs text-slate-400">WPM</span>
                  </span>
                  <span className="hidden sm:inline text-slate-700 dark:text-slate-200">
                    {liveSpeed.cpm} <span className="text-xs text-slate-400">CPM</span>
                  </span>
                </>
              )}
              <span className="text-emerald-700 dark:text-emerald-400 font-semibold">
                {stats.accuracy}%
              </span>
              <span className="text-xs text-slate-500 dark:text-slate-400 font-bengali">
                ভুল:{' '}
                <span
                  className={`font-mono ${
                    stats.incorrectChars > 0
                      ? 'text-rose-600 dark:text-rose-400 font-semibold'
                      : ''
                  }`}
                >
                  {stats.incorrectChars}
                </span>
              </span>
              <span className="hidden md:inline text-xs text-slate-500 dark:text-slate-400 font-bengali">
                ব্যাকস্পেস: <span className="font-mono">{backspaceCount}</span>
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() =>
                  passageMeta.isCustom
                    ? resetSessionOnly()
                    : loadNewStream(difficultyFilter)
                }
                aria-label="রিসেট ও নতুন গল্প"
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800 whitespace-nowrap font-bengali"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">রিসেট</span>
              </button>
              {status === 'running' && (
                <button
                  type="button"
                  onClick={finalizeTest}
                  className="px-2.5 py-1 rounded-md bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-medium whitespace-nowrap font-bengali"
                >
                  শেষ
                </button>
              )}
            </div>
          </div>

          {/* Single Unified Interactive Passage Canvas (Word + Grapheme Safe — Zero broken vowel signs) */}
          <div className="relative">
            <div
              ref={refScrollBoxRef}
              style={{ height: `${singleBoxHeight}px` }}
              className={`px-5 sm:px-7 py-5 overflow-y-auto font-bengali select-none leading-[2.15] flex flex-wrap content-start gap-x-2 gap-y-1 ${readingClass}`}
              aria-label="Bengali typing passage"
            >
              {targetWords.map((word, wIdx) => {
                const isCompletedWord = wIdx < activeWordIdx;
                const isActiveWord = wIdx === activeWordIdx;
                const uWord = typedWords[wIdx] ?? '';

                // Completed words: entire word shaped cleanly
                if (isCompletedWord) {
                  const isWordExact = uWord === word;
                  return (
                    <span
                      key={wIdx}
                      className={
                        isWordExact
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-rose-600 dark:text-rose-400 bg-rose-100/80 dark:bg-rose-950/70 underline decoration-rose-500 rounded-xs px-0.5'
                      }
                    >
                      {word}
                    </span>
                  );
                }

                // Upcoming words: entire word shaped cleanly
                if (!isActiveWord) {
                  return (
                    <span key={wIdx} className="text-slate-400 dark:text-slate-500">
                      {word}
                    </span>
                  );
                }

                // Active word: segmented strictly by valid Bengali grapheme clusters (শু, রু, স্বা, ষ্ট্য)
                const tGraphemes = splitGraphemes(word);
                const uGraphemes = splitGraphemes(uWord);
                const isWordPrefixValid =
                  uWord.length === 0 || word.startsWith(uWord);

                return (
                  <span
                    key={wIdx}
                    ref={activeWordRef}
                    className={`inline-flex items-baseline rounded-xs px-1 -mx-1 ${
                      !isWordPrefixValid
                        ? 'bg-rose-50 dark:bg-rose-950/50 border-b-2 border-rose-500'
                        : inputFocused
                          ? 'bg-emerald-50/90 dark:bg-emerald-950/50 border-b-2 border-emerald-600'
                          : 'bg-slate-100 dark:bg-slate-800/80'
                    }`}
                  >
                    {tGraphemes.map((g, gIdx) => {
                      let gClass = 'text-slate-800 dark:text-slate-100';

                      if (gIdx < uGraphemes.length) {
                        const ug = uGraphemes[gIdx];
                        if (ug === g) {
                          gClass = 'text-emerald-700 dark:text-emerald-400 font-medium';
                        } else if (
                          gIdx === uGraphemes.length - 1 &&
                          g.startsWith(ug)
                        ) {
                          // Mid-syllable composition (e.g. typed 'শ' for 'শু') — keeps 'শু' intact!
                          gClass = 'text-slate-950 dark:text-white underline decoration-emerald-600 decoration-2';
                        } else {
                          gClass = 'text-rose-600 dark:text-rose-400 font-medium';
                        }
                      } else if (gIdx === uGraphemes.length && inputFocused) {
                        gClass = 'text-slate-950 dark:text-white';
                      }

                      return (
                        <span key={gIdx} className={gClass}>
                          {g}
                        </span>
                      );
                    })}
                  </span>
                );
              })}
            </div>

            {/* Tap/Click to Start Bar (when keyboard is closed) */}
            {!inputFocused && (
              <div className="px-5 py-2.5 border-t border-slate-100 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-900/90 flex items-center justify-center gap-2 text-xs font-medium text-emerald-700 dark:text-emerald-400 font-bengali">
                <Keyboard className="w-4 h-4" />
                <span>টাইপ শুরু করতে এখানে ট্যাপ বা ক্লিক করুন</span>
              </div>
            )}

            {/* Hidden IME-safe input */}
            <textarea
              id="bengali-typing-input"
              ref={textareaRef}
              value={typedText}
              onFocus={handleInputFocus}
              onBlur={() => setInputFocused(false)}
              onChange={(e) => handleTextChange(e.target.value)}
              onKeyDown={handleKeyDown}
              onCompositionStart={() => {
                isComposingRef.current = true;
              }}
              onCompositionEnd={(e) => {
                isComposingRef.current = false;
                handleTextChange(e.currentTarget.value);
              }}
              spellCheck={false}
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="off"
              aria-label="Bengali typing input"
              className="absolute top-1/2 left-0 w-px h-px opacity-0 pointer-events-none resize-none"
            />
          </div>
        </section>
      )}
    </div>
  );
}
