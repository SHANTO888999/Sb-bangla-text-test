import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  HelpCircle,
  Play,
  RotateCcw,
  SkipForward,
  XCircle,
} from 'lucide-react';
import type {
  DifficultyFilter,
  KnowledgeCategory,
  Question,
  QuestionFormat,
  QuizAnswerRecord,
  QuizResult,
  UserSettings,
} from '../types';
import {
  CATEGORY_META,
  DIFFICULTY_LABELS,
  formatDuration,
  getQuestionsByCategory,
  getReadingSizeClass,
  getSkillLevel,
  isWrittenAnswerCorrect,
  selectUniqueQuestions,
} from '../utils/testHelpers';

interface QuizSectionViewProps {
  category: KnowledgeCategory;
  settings: UserSettings;
  onSaveResult: (result: QuizResult) => void;
}

type Stage = 'setup' | 'active' | 'result';
type ReviewFilter = 'all' | 'incorrect' | 'correct' | 'skipped';

export function QuizSectionView({
  category,
  settings,
  onSaveResult,
}: QuizSectionViewProps) {
  const meta = CATEGORY_META[category];
  const fullPool = useMemo(() => getQuestionsByCategory(category), [category]);

  // Setup state
  const [stage, setStage] = useState<Stage>('setup');
  const [difficulty, setDifficulty] = useState<DifficultyFilter>(settings.defaultDifficulty);
  const [subCategory, setSubCategory] = useState<string>('সব বিষয়');
  const [questionCount, setQuestionCount] = useState<number>(10);
  const [timedMode, setTimedMode] = useState<boolean>(true);
  const [formatFilter, setFormatFilter] = useState<'all' | QuestionFormat>('all');

  // Active test state
  const [questions, setQuestions] = useState<Question[]>([]);
  const [answersMap, setAnswersMap] = useState<Record<string, string>>({});
  const [currentIndex, setCurrentIndex] = useState<number>(0);
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(0);
  const [totalSecondsAllowed, setTotalSecondsAllowed] = useState<number>(0);
  const [showSubmitConfirm, setShowSubmitConfirm] = useState<boolean>(false);

  // Result state
  const [result, setResult] = useState<QuizResult | null>(null);
  const [reviewFilter, setReviewFilter] = useState<ReviewFilter>('all');

  // Reset to setup cleanly when user switches between Spelling / Grammar / Vocabulary / Literature
  useEffect(() => {
    setStage('setup');
    setSubCategory('সব বিষয়');
    setDifficulty(settings.defaultDifficulty);
    setQuestions([]);
    setAnswersMap({});
    setCurrentIndex(0);
    setResult(null);
    setShowSubmitConfirm(false);
  }, [category, settings.defaultDifficulty]);

  const startTest = () => {
    const selected = selectUniqueQuestions({
      category,
      difficulty,
      subCategory,
      formatFilter,
      count: questionCount,
    });
    setQuestions(selected);
    setAnswersMap({});
    setCurrentIndex(0);
    setElapsedSeconds(0);
    // 45 seconds per question when timed
    setTotalSecondsAllowed(selected.length * 45);
    setShowSubmitConfirm(false);
    setResult(null);
    setStage('active');
  };

  const submitTest = useCallback(() => {
    if (questions.length === 0) return;

    let correctCount = 0;
    let incorrectCount = 0;
    let skippedCount = 0;

    const records: QuizAnswerRecord[] = questions.map((q) => {
      const rawAns = (answersMap[q.id] ?? '').trim();
      if (!rawAns) {
        skippedCount++;
        return {
          questionId: q.id,
          userAnswer: '',
          isCorrect: false,
          isSkipped: true,
        };
      }

      const isCorrect =
        q.format === 'mcq'
          ? rawAns === q.correctAnswer
          : isWrittenAnswerCorrect(q, rawAns);

      if (isCorrect) {
        correctCount++;
      } else {
        incorrectCount++;
      }

      return {
        questionId: q.id,
        userAnswer: rawAns,
        isCorrect,
        isSkipped: false,
      };
    });

    const totalQuestions = questions.length;
    const scorePercentage = Math.round((correctCount / totalQuestions) * 100);
    const attempted = correctCount + incorrectCount;
    const accuracyPercentage =
      attempted > 0 ? Math.round((correctCount / attempted) * 100) : 0;
    const skill = getSkillLevel(scorePercentage);

    const quizResult: QuizResult = {
      id: `qz-${category}-${Date.now()}`,
      timestamp: new Date().toISOString(),
      category,
      difficulty,
      totalQuestions,
      correctCount,
      incorrectCount,
      skippedCount,
      scorePercentage,
      accuracyPercentage,
      timeTakenSeconds: elapsedSeconds,
      timed: timedMode,
      skillLevel: `${skill.bn} (${skill.en})`,
      answers: records,
      questions,
    };

    setShowSubmitConfirm(false);
    setResult(quizResult);
    setReviewFilter('all');
    setStage('result');
    onSaveResult(quizResult);
  }, [questions, answersMap, category, difficulty, elapsedSeconds, timedMode, onSaveResult]);

  useEffect(() => {
    if (stage !== 'active') return;
    const timer = window.setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [stage]);

  useEffect(() => {
    if (stage === 'active' && timedMode && totalSecondsAllowed > 0 && elapsedSeconds >= totalSecondsAllowed) {
      submitTest();
    }
  }, [stage, timedMode, totalSecondsAllowed, elapsedSeconds, submitTest]);

  const readingClass = getReadingSizeClass(settings.readingTextSize);

  // SETUP VIEW
  if (stage === 'setup') {
    return (
      <div className="space-y-6">
        <section className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 sm:p-7 space-y-6">
          <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-4">
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-slate-100 font-bengali">
              {meta.titleBn}
            </h1>
            <span className="text-xs text-slate-500 dark:text-slate-400 font-bengali">
              {meta.titleEn} · {fullPool.length}টি প্রশ্ন
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {/* Difficulty */}
            <div className="space-y-2">
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 font-bengali">
                কঠিন্যের স্তর
              </label>
              <div className="flex flex-wrap gap-2">
                {(['easy', 'medium', 'hard', 'expert', 'mixed'] as const).map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => setDifficulty(lvl)}
                    className={`px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors font-bengali whitespace-nowrap ${
                      difficulty === lvl
                        ? 'border-emerald-600 bg-emerald-50 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                        : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    {DIFFICULTY_LABELS[lvl].bn}
                  </button>
                ))}
              </div>
            </div>

            {/* Sub-topic */}
            <div className="space-y-2">
              <label
                htmlFor="subtopic-select"
                className="block text-xs font-medium text-slate-600 dark:text-slate-300 font-bengali"
              >
                বিষয়
              </label>
              <select
                id="subtopic-select"
                value={subCategory}
                onChange={(e) => setSubCategory(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-slate-100 font-bengali focus:outline-none focus:ring-2 focus:ring-emerald-600"
              >
                {meta.subTopics.map((topic) => (
                  <option key={topic} value={topic}>
                    {topic}
                  </option>
                ))}
              </select>
            </div>

            {/* Question Count */}
            <div className="space-y-2">
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 font-bengali">
                প্রশ্ন সংখ্যা
              </label>
              <div className="inline-flex p-1 rounded-lg bg-slate-100 dark:bg-slate-800">
                {[5, 10, 15, 20].map((cnt) => (
                  <button
                    key={cnt}
                    type="button"
                    onClick={() => setQuestionCount(cnt)}
                    className={`px-4 py-1.5 rounded-md text-xs font-medium transition-colors font-bengali whitespace-nowrap ${
                      questionCount === cnt
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                    }`}
                  >
                    {cnt}টি
                  </button>
                ))}
              </div>
            </div>

            {/* Format & Timer Mode */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 font-bengali">
                  ধরন
                </label>
                <div className="inline-flex p-1 rounded-lg bg-slate-100 dark:bg-slate-800">
                  {(
                    [
                      { id: 'all', label: 'সব' },
                      { id: 'mcq', label: 'MCQ' },
                      { id: 'written', label: 'লিখিত' },
                    ] as const
                  ).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setFormatFilter(f.id)}
                      className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors font-bengali whitespace-nowrap ${
                        formatFilter === f.id
                          ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 font-bengali">
                  সময়
                </label>
                <div className="inline-flex p-1 rounded-lg bg-slate-100 dark:bg-slate-800">
                  <button
                    type="button"
                    onClick={() => setTimedMode(true)}
                    className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors font-bengali whitespace-nowrap ${
                      timedMode
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    সময়বদ্ধ
                  </button>
                  <button
                    type="button"
                    onClick={() => setTimedMode(false)}
                    className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors font-bengali whitespace-nowrap ${
                      !timedMode
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    উন্মুক্ত
                  </button>
                </div>
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
            <span className="text-xs text-slate-500 dark:text-slate-400 font-bengali font-mono tabular-nums">
              {timedMode ? formatDuration(questionCount * 45) : 'সময়সীমাহীন'}
            </span>
            <button
              type="button"
              onClick={startTest}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-medium transition-colors whitespace-nowrap"
            >
              <Play className="w-4 h-4" />
              <span className="font-bengali">শুরু করুন</span>
            </button>
          </div>
        </section>
      </div>
    );
  }

  // ACTIVE TEST VIEW
  if (stage === 'active' && questions.length > 0) {
    const currentQ = questions[currentIndex];
    const currentAnswer = answersMap[currentQ.id] ?? '';
    const answeredCount = questions.filter((q) => (answersMap[q.id] ?? '').trim().length > 0).length;
    const unansweredCount = questions.length - answeredCount;
    const remaining = Math.max(0, totalSecondsAllowed - elapsedSeconds);
    const progressPct = Math.round(((currentIndex + 1) / questions.length) * 100);

    const setAnswerForCurrent = (val: string) => {
      setAnswersMap((prev) => ({ ...prev, [currentQ.id]: val }));
      if (settings.autoAdvanceMcq && currentQ.format === 'mcq' && currentIndex < questions.length - 1) {
        window.setTimeout(() => {
          setCurrentIndex((idx) => Math.min(questions.length - 1, idx + 1));
        }, 180);
      }
    };

    return (
      <div className="space-y-5">
        {/* Top Test Status Strip */}
        <section className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 sm:p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs text-slate-600 dark:text-slate-300 font-bengali flex items-center gap-2">
              <span className="font-semibold text-slate-900 dark:text-slate-100">{meta.titleBn}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">
                প্রশ্ন {currentIndex + 1} / {questions.length}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">উত্তরিত: {answeredCount}</span>
            </div>

            <div className="flex items-center gap-3">
              <div
                className={`inline-flex items-center gap-1.5 text-sm font-mono tabular-nums font-semibold ${
                  timedMode && remaining <= 30
                    ? 'text-rose-600 dark:text-rose-400'
                    : 'text-slate-800 dark:text-slate-100'
                }`}
              >
                <Clock className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
                <span>{timedMode ? formatDuration(remaining) : formatDuration(elapsedSeconds)}</span>
              </div>

              <button
                type="button"
                onClick={() => setShowSubmitConfirm(true)}
                className="px-4 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-medium transition-colors whitespace-nowrap font-bengali"
              >
                জমা দিন
              </button>
            </div>
          </div>

          <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
            <div
              className="h-full bg-emerald-600 transition-all duration-150"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </section>

        {/* Main Split: Question Stage + Question Palette */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <section className="lg:col-span-8 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 sm:p-7 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400 font-bengali">
              <span>
                {currentQ.subCategory} · {DIFFICULTY_LABELS[currentQ.difficulty].bn}
              </span>
              <span>{currentQ.format === 'mcq' ? 'বহুনির্বাচনি (MCQ)' : 'লিখিত উত্তর'}</span>
            </div>

            <div className="space-y-3">
              <h2 className={`font-semibold text-slate-900 dark:text-slate-100 font-bengali ${readingClass}`}>
                {currentIndex + 1}. {currentQ.prompt}
              </h2>
              {currentQ.contextText && (
                <p className="text-sm text-slate-600 dark:text-slate-400 font-bengali bg-slate-50 dark:bg-slate-800/60 px-3.5 py-2.5 rounded-lg">
                  {currentQ.contextText}
                </p>
              )}
            </div>

            {currentQ.format === 'mcq' && currentQ.options ? (
              <div className="space-y-2.5">
                {currentQ.options.map((opt, idx) => {
                  const selected = currentAnswer === opt;
                  const optionLetter = ['ক', 'খ', 'গ', 'ঘ'][idx] ?? String(idx + 1);
                  return (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => setAnswerForCurrent(opt)}
                      className={`w-full text-left flex items-start gap-3 px-4 py-3.5 rounded-lg border transition-colors font-bengali ${
                        selected
                          ? 'border-emerald-600 bg-emerald-50/80 dark:bg-emerald-950/50 text-slate-900 dark:text-slate-100'
                          : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60 text-slate-800 dark:text-slate-200'
                      }`}
                    >
                      <span
                        className={`inline-flex items-center justify-center w-6 h-6 rounded-md text-xs font-medium shrink-0 mt-0.5 ${
                          selected
                            ? 'bg-emerald-700 text-white'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        {optionLetter}
                      </span>
                      <span className="text-sm sm:text-base leading-relaxed">{opt}</span>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="space-y-2">
                <label
                  htmlFor="written-question-input"
                  className="block text-xs font-medium text-slate-600 dark:text-slate-300 font-bengali"
                >
                  আপনার উত্তর বাংলায় লিখুন
                </label>
                <input
                  id="written-question-input"
                  type="text"
                  value={currentAnswer}
                  onChange={(e) =>
                    setAnswersMap((prev) => ({ ...prev, [currentQ.id]: e.target.value }))
                  }
                  placeholder="এখানে সঠিক উত্তর লিখুন..."
                  className={`w-full px-4 py-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-bengali focus:outline-none focus:ring-2 focus:ring-emerald-600 ${readingClass}`}
                />
              </div>
            )}

            {/* Navigation Footer */}
            <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                disabled={currentIndex === 0}
                onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 transition-colors whitespace-nowrap font-bengali"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>পূর্ববর্তী</span>
              </button>

              <div className="flex items-center gap-2">
                {currentAnswer && (
                  <button
                    type="button"
                    onClick={() =>
                      setAnswersMap((prev) => {
                        const copy = { ...prev };
                        delete copy[currentQ.id];
                        return copy;
                      })
                    }
                    className="px-3 py-2 rounded-lg text-xs font-medium text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 font-bengali"
                  >
                    উত্তর মুছুন
                  </button>
                )}

                {currentIndex < questions.length - 1 ? (
                  <button
                    type="button"
                    onClick={() => setCurrentIndex((i) => Math.min(questions.length - 1, i + 1))}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:bg-emerald-700 dark:hover:bg-emerald-400 text-xs font-medium transition-colors whitespace-nowrap font-bengali"
                  >
                    <span>{currentAnswer ? 'পরবর্তী' : 'এড়িয়ে যান'}</span>
                    {currentAnswer ? (
                      <ArrowRight className="w-3.5 h-3.5" />
                    ) : (
                      <SkipForward className="w-3.5 h-3.5" />
                    )}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setShowSubmitConfirm(true)}
                    className="px-4 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-medium transition-colors whitespace-nowrap font-bengali"
                  >
                    পরীক্ষা জমা দিন
                  </button>
                )}
              </div>
            </div>
          </section>

          {/* Question Navigator Grid */}
          <aside className="lg:col-span-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 font-bengali">
              প্রশ্ন নেভিগেশন
            </h3>
            <div className="grid grid-cols-5 gap-2">
              {questions.map((q, idx) => {
                const isAnswered = (answersMap[q.id] ?? '').trim().length > 0;
                const isCurr = idx === currentIndex;
                return (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => setCurrentIndex(idx)}
                    className={`h-9 rounded-lg text-xs font-mono tabular-nums font-medium border transition-colors ${
                      isCurr
                        ? 'border-emerald-600 bg-emerald-700 text-white'
                        : isAnswered
                          ? 'border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300'
                          : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 text-slate-600 dark:text-slate-400 hover:border-slate-300'
                    }`}
                  >
                    {idx + 1}
                  </button>
                );
              })}
            </div>
            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 font-bengali space-y-1">
              <p>উত্তরিত: {answeredCount}টি · বাকি: {unansweredCount}টি</p>
              <button
                type="button"
                onClick={() => setStage('setup')}
                className="text-rose-600 dark:text-rose-400 hover:underline pt-1"
              >
                পরীক্ষা বাতিল করে ফিরে যান
              </button>
            </div>
          </aside>
        </div>

        {/* Submit Confirmation Modal */}
        {showSubmitConfirm && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/50">
            <div className="w-full max-w-md rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-4">
              <div className="flex items-start gap-3">
                <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100 font-bengali">
                    পরীক্ষা জমা দেওয়ার নিশ্চিতকরণ
                  </h3>
                  <p className="text-sm text-slate-600 dark:text-slate-300 font-bengali">
                    আপনি {questions.length}টি প্রশ্নের মধ্যে {answeredCount}টির উত্তর দিয়েছেন
                    {unansweredCount > 0 ? ` এবং ${unansweredCount}টি প্রশ্ন উত্তরহীন রয়েছে` : ''}। আপনি কি ফলাফল দেখতে চান?
                  </p>
                </div>
              </div>
              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowSubmitConfirm(false)}
                  className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 font-bengali"
                >
                  ফিরে যান
                </button>
                <button
                  type="button"
                  onClick={submitTest}
                  className="px-4 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-medium font-bengali"
                >
                  হ্যাঁ, জমা দিন
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // RESULT DASHBOARD
  if (stage === 'result' && result) {
    const filteredRecords = result.answers.filter((rec) => {
      if (reviewFilter === 'incorrect') return !rec.isCorrect && !rec.isSkipped;
      if (reviewFilter === 'correct') return rec.isCorrect;
      if (reviewFilter === 'skipped') return rec.isSkipped;
      return true;
    });

    return (
      <div className="space-y-6">
        <section className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 sm:p-8 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-5">
            <div>
              <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400 font-bengali">
                {meta.titleBn} · ফলাফল বিশ্লেষণ
              </p>
              <h1 className="mt-1 text-2xl font-bold text-slate-900 dark:text-slate-100 font-bengali">
                মোট নম্বর: {result.correctCount} / {result.totalQuestions} ({result.scorePercentage}%)
              </h1>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 font-bengali">
                দক্ষতার স্তর: {result.skillLevel} · কঠিন্য: {DIFFICULTY_LABELS[result.difficulty].bn}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={startTest}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-medium transition-colors whitespace-nowrap font-bengali"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>নতুন সেটে পরীক্ষা দিন</span>
              </button>
              <button
                type="button"
                onClick={() => setStage('setup')}
                className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap font-bengali"
              >
                সেটিংস পরিবর্তন
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            <div className="p-4 rounded-lg bg-slate-50 dark:bg-slate-800/60">
              <p className="text-xs text-slate-500 dark:text-slate-400 font-bengali">শতকরা স্কোর</p>
              <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                {result.scorePercentage}%
              </p>
            </div>
            <div className="p-4 rounded-lg bg-slate-50 dark:bg-slate-800/60">
              <p className="text-xs text-slate-500 dark:text-slate-400 font-bengali">সঠিক উত্তর</p>
              <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                {result.correctCount}
              </p>
            </div>
            <div className="p-4 rounded-lg bg-slate-50 dark:bg-slate-800/60">
              <p className="text-xs text-slate-500 dark:text-slate-400 font-bengali">ভুল উত্তর</p>
              <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-rose-600 dark:text-rose-400">
                {result.incorrectCount}
              </p>
            </div>
            <div className="p-4 rounded-lg bg-slate-50 dark:bg-slate-800/60">
              <p className="text-xs text-slate-500 dark:text-slate-400 font-bengali">এড়িয়ে যাওয়া</p>
              <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-slate-700 dark:text-slate-300">
                {result.skippedCount}
              </p>
            </div>
            <div className="p-4 rounded-lg bg-slate-50 dark:bg-slate-800/60">
              <p className="text-xs text-slate-500 dark:text-slate-400 font-bengali">নির্ভুলতা</p>
              <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                {result.accuracyPercentage}%
              </p>
            </div>
            <div className="p-4 rounded-lg bg-slate-50 dark:bg-slate-800/60">
              <p className="text-xs text-slate-500 dark:text-slate-400 font-bengali">সময় ব্যয়</p>
              <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                {formatDuration(result.timeTakenSeconds)}
              </p>
            </div>
          </div>
        </section>

        {/* Detailed Answer Review */}
        <section className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100 font-bengali">
              বিস্তারিত উত্তর ও ব্যাখ্যা পর্যালোচনা
            </h2>

            <div className="inline-flex flex-wrap p-1 rounded-lg bg-slate-100 dark:bg-slate-800">
              {(
                [
                  { id: 'all', label: `সবগুলো (${result.totalQuestions})` },
                  { id: 'incorrect', label: `ভুল (${result.incorrectCount})` },
                  { id: 'correct', label: `সঠিক (${result.correctCount})` },
                  { id: 'skipped', label: `বাদ (${result.skippedCount})` },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setReviewFilter(tab.id)}
                  className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap font-bengali ${
                    reviewFilter === tab.id
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {filteredRecords.length === 0 ? (
              <p className="py-8 text-center text-sm text-slate-500 dark:text-slate-400 font-bengali">
                এই শ্রেণিতে কোনো প্রশ্ন নেই।
              </p>
            ) : (
              filteredRecords.map((rec) => {
                const qIndex = result.questions.findIndex((q) => q.id === rec.questionId);
                const q = result.questions[qIndex];
                if (!q) return null;

                return (
                  <div key={q.id} className="py-5 first:pt-2 last:pb-2 space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <p className="text-sm sm:text-base font-medium text-slate-900 dark:text-slate-100 font-bengali">
                        {qIndex + 1}. {q.prompt}
                      </p>
                      <span
                        className={`inline-flex items-center gap-1 text-xs font-medium shrink-0 font-bengali ${
                          rec.isCorrect
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : rec.isSkipped
                              ? 'text-slate-500 dark:text-slate-400'
                              : 'text-rose-600 dark:text-rose-400'
                        }`}
                      >
                        {rec.isCorrect ? (
                          <>
                            <CheckCircle2 className="w-4 h-4" />
                            <span>সঠিক</span>
                          </>
                        ) : rec.isSkipped ? (
                          <>
                            <HelpCircle className="w-4 h-4" />
                            <span>উত্তরহীন</span>
                          </>
                        ) : (
                          <>
                            <XCircle className="w-4 h-4" />
                            <span>ভুল</span>
                          </>
                        )}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm font-bengali">
                      <div className="px-3.5 py-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/50">
                        <span className="text-xs text-slate-500 dark:text-slate-400 block">
                          আপনার উত্তর
                        </span>
                        <span
                          className={`font-medium ${
                            rec.isCorrect
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : rec.isSkipped
                                ? 'text-slate-400'
                                : 'text-rose-600 dark:text-rose-400'
                          }`}
                        >
                          {rec.isSkipped ? 'উত্তর দেওয়া হয়নি' : rec.userAnswer}
                        </span>
                      </div>
                      <div className="px-3.5 py-2.5 rounded-lg bg-emerald-50/70 dark:bg-emerald-950/30">
                        <span className="text-xs text-emerald-800 dark:text-emerald-300 block">
                          সঠিক উত্তর
                        </span>
                        <span className="font-medium text-emerald-900 dark:text-emerald-200">
                          {q.correctAnswer}
                        </span>
                      </div>
                    </div>

                    <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 font-bengali leading-relaxed">
                      <span className="font-semibold text-slate-800 dark:text-slate-200">ব্যাখ্যা: </span>
                      {q.explanation}
                    </p>
                  </div>
                );
              })
            )}
          </div>
        </section>
      </div>
    );
  }

  return null;
}
