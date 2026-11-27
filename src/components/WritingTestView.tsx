import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Clock,
  FileEdit,
  Loader2,
  RotateCcw,
  Send,
  WifiOff,
} from 'lucide-react';
import type {
  Difficulty,
  NavSection,
  UserSettings,
  WritingAnalysisResult,
  WritingPrompt,
  WritingTaskType,
  WritingTestResult,
} from '../types';
import { WRITING_PROMPTS } from '../data/writingPrompts';
import { DIFFICULTY_LABELS, formatDuration, getReadingSizeClass } from '../utils/testHelpers';
import { WritingAnalysisResultView } from './WritingAnalysisResultView';
import { analyzeBengaliOffline } from '../utils/offlineBengaliAnalyzer';

interface WritingTestViewProps {
  settings: UserSettings;
  onSaveResult: (result: WritingTestResult) => void;
  onNavigate: (section: NavSection) => void;
}

const TASK_TYPES: Array<{ id: WritingTaskType | 'all'; labelBn: string }> = [
  { id: 'all', labelBn: 'সব ধরন' },
  { id: 'paragraph', labelBn: 'অনুচ্ছেদ লিখন' },
  { id: 'essay', labelBn: 'প্রবন্ধ রচনা' },
  { id: 'story', labelBn: 'গল্প লিখন' },
  { id: 'creative', labelBn: 'সৃজনশীল লেখা' },
  { id: 'sentence-formation', labelBn: 'বাক্য গঠন' },
  { id: 'text-correction', labelBn: 'পাঠ্য সংশোধন' },
];

export function WritingTestView({
  settings,
  onSaveResult,
  onNavigate,
}: WritingTestViewProps) {
  const [taskFilter, setTaskFilter] = useState<WritingTaskType | 'all'>('all');
  const [difficultyFilter, setDifficultyFilter] = useState<Difficulty | 'all'>('all');
  const [selectedPrompt, setSelectedPrompt] = useState<WritingPrompt>(WRITING_PROMPTS[0]);

  const [responseText, setResponseText] = useState('');
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [timerActive, setTimerActive] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [offlineNote, setOfflineNote] = useState<string | null>(null);
  const [evaluationResult, setEvaluationResult] = useState<WritingTestResult | null>(null);

  const filteredPrompts = useMemo(() => {
    return WRITING_PROMPTS.filter((p) => {
      if (taskFilter !== 'all' && p.taskType !== taskFilter) return false;
      if (difficultyFilter !== 'all' && p.difficulty !== difficultyFilter) return false;
      return true;
    });
  }, [taskFilter, difficultyFilter]);

  useEffect(() => {
    if (filteredPrompts.length > 0 && !filteredPrompts.some((p) => p.id === selectedPrompt.id)) {
      setSelectedPrompt(filteredPrompts[0]);
      setResponseText('');
      setEvaluationResult(null);
      setError(null);
      setOfflineNote(null);
      setElapsedSeconds(0);
      setTimerActive(false);
    }
  }, [filteredPrompts, selectedPrompt.id]);

  useEffect(() => {
    if (!timerActive || evaluationResult) return;
    const id = window.setInterval(() => {
      setElapsedSeconds((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerActive, evaluationResult]);

  const wordCount = useMemo(() => {
    const trimmed = responseText.trim();
    if (!trimmed) return 0;
    return trimmed.split(/\s+/).length;
  }, [responseText]);

  const handleSelectPrompt = (prompt: WritingPrompt) => {
    setSelectedPrompt(prompt);
    setResponseText('');
    setEvaluationResult(null);
    setError(null);
    setOfflineNote(null);
    setElapsedSeconds(0);
    setTimerActive(false);
  };

  const applyOfflineEvaluation = (trimmed: string, reason: string) => {
    const localAnalysis = analyzeBengaliOffline(trimmed);
    const resultObj: WritingTestResult = {
      id: `wt-${Date.now()}`,
      timestamp: new Date().toISOString(),
      promptId: selectedPrompt.id,
      promptTitle: selectedPrompt.title,
      taskType: selectedPrompt.taskType,
      difficulty: selectedPrompt.difficulty,
      timeTakenSeconds: elapsedSeconds,
      wordCount,
      analysis: localAnalysis,
    };
    setEvaluationResult(resultObj);
    setOfflineNote(reason);
    setError(null);
    onSaveResult(resultObj);
  };

  const handleSubmitWriting = async () => {
    const trimmed = responseText.trim();
    if (trimmed.length < 10) {
      setError('মূল্যায়নের জন্য অন্তত ১০ অক্ষরের উত্তর লিখুন।');
      return;
    }

    setLoading(true);
    setError(null);
    setOfflineNote(null);
    setTimerActive(false);

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      applyOfflineEvaluation(
        trimmed,
        'অফলাইন নিয়মভিত্তিক মূল্যায়ন দেখানো হচ্ছে। অনলাইনে থাকলে আরও গভীর AI মূল্যায়ন পাবেন।'
      );
      setLoading(false);
      return;
    }

    try {
      const res = await fetch('/api/evaluate-writing-test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: trimmed,
          promptTitle: selectedPrompt.title,
          promptInstruction: `${selectedPrompt.prompt}${
            selectedPrompt.keywords ? ` (নির্ধারিত শব্দ: ${selectedPrompt.keywords.join(', ')})` : ''
          }`,
          taskType: selectedPrompt.taskType,
          difficulty: selectedPrompt.difficulty,
          sourceText: selectedPrompt.sourceText ?? '',
        }),
      });

      const contentType = res.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        applyOfflineEvaluation(
          trimmed,
          'নিয়মভিত্তিক বাংলা বানান, সাধু-চলিত ও বিরামচিহ্ন মূল্যায়ন দেখানো হচ্ছে।'
        );
        return;
      }

      const data = (await res.json()) as WritingAnalysisResult & { error?: string; code?: string };
      if (!res.ok) {
        if (data.code === 'AI_NOT_CONFIGURED' || data.code === 'AI_UNAVAILABLE' || res.status >= 500 || res.status === 404) {
          applyOfflineEvaluation(
            trimmed,
            'নিয়মভিত্তিক বাংলা বানান ও ব্যাকরণ মূল্যায়ন দেখানো হচ্ছে।'
          );
          return;
        }
        setError(
          data.error ??
            'AI রচনা মূল্যায়ন এই মুহূর্তে অনুপলব্ধ। অনুগ্রহ করে অন্য পরীক্ষা বিভাগগুলোতে অনুশীলন করুন।'
        );
        return;
      }

      const resultObj: WritingTestResult = {
        id: `wt-${Date.now()}`,
        timestamp: new Date().toISOString(),
        promptId: selectedPrompt.id,
        promptTitle: selectedPrompt.title,
        taskType: selectedPrompt.taskType,
        difficulty: selectedPrompt.difficulty,
        timeTakenSeconds: elapsedSeconds,
        wordCount,
        analysis: data,
      };

      setEvaluationResult(resultObj);
      onSaveResult(resultObj);
    } catch {
      applyOfflineEvaluation(
        trimmed,
        'সার্ভারের সাথে সংযোগ না থাকায় অফলাইন নিয়মভিত্তিক মূল্যায়ন দেখানো হচ্ছে।'
      );
    } finally {
      setLoading(false);
    }
  };

  const readingClass = getReadingSizeClass(settings.readingTextSize);

  return (
    <div className="space-y-6">
      {/* Header & Task Filters */}
      <section className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-3.5">
        <div className="flex items-center justify-between gap-4">
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-slate-100 font-bengali">
            বাংলা রচনা ও লেখার দক্ষতা
          </h1>
          <div className="inline-flex items-center gap-2 text-sm font-mono tabular-nums text-slate-700 dark:text-slate-200">
            <Clock className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
            <span>{formatDuration(elapsedSeconds)}</span>
          </div>
        </div>

        <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {TASK_TYPES.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTaskFilter(t.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap font-bengali ${
                  taskFilter === t.id
                    ? 'bg-emerald-700 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                {t.labelBn}
              </button>
            ))}
          </div>

          <div className="inline-flex items-center p-1 rounded-lg bg-slate-100 dark:bg-slate-800 self-start">
            {(['all', 'easy', 'medium', 'hard', 'expert'] as const).map((lvl) => (
              <button
                key={lvl}
                type="button"
                onClick={() => setDifficultyFilter(lvl)}
                className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap font-bengali ${
                  difficultyFilter === lvl
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {lvl === 'all' ? 'সব স্তর' : DIFFICULTY_LABELS[lvl].bn}
              </button>
            ))}
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Prompt Selector List */}
        <aside className="lg:col-span-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 space-y-2">
          <h2 className="px-2 py-1 text-xs font-semibold text-slate-500 dark:text-slate-400 font-bengali">
            বিষয় নির্বাচন করুন ({filteredPrompts.length})
          </h2>
          {filteredPrompts.length === 0 ? (
            <p className="px-2 py-4 text-xs text-slate-500 dark:text-slate-400 font-bengali">
              এই ফিল্টারে কোনো বিষয় পাওয়া যায়নি।
            </p>
          ) : (
            <div className="space-y-1.5">
              {filteredPrompts.map((p) => {
                const active = selectedPrompt.id === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => handleSelectPrompt(p)}
                    className={`w-full text-left p-3 rounded-lg border transition-colors space-y-1 ${
                      active
                        ? 'border-emerald-600 bg-emerald-50/70 dark:bg-emerald-950/40'
                        : 'border-transparent hover:bg-slate-50 dark:hover:bg-slate-800/60'
                    }`}
                  >
                    <p className="text-xs text-emerald-700 dark:text-emerald-400 font-bengali">
                      {p.taskTypeLabelBn} · {DIFFICULTY_LABELS[p.difficulty].bn}
                    </p>
                    <p className="text-sm font-medium text-slate-900 dark:text-slate-100 font-bengali">
                      {p.title}
                    </p>
                  </button>
                );
              })}
            </div>
          )}
        </aside>

        {/* Active Writing Stage */}
        <section className="lg:col-span-8 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-5">
          <div className="space-y-2 border-b border-slate-200 dark:border-slate-800 pb-4">
            <p className="text-xs text-slate-500 dark:text-slate-400 font-bengali">
              {selectedPrompt.taskTypeLabelBn} · {DIFFICULTY_LABELS[selectedPrompt.difficulty].bn} · পরামর্শকৃত দৈর্ঘ্য:{' '}
              {selectedPrompt.suggestedWords}
            </p>
            <h2 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-slate-100 font-bengali">
              {selectedPrompt.title}
            </h2>
            <p className="text-sm text-slate-700 dark:text-slate-300 font-bengali leading-relaxed">
              {selectedPrompt.prompt}
            </p>

            {selectedPrompt.keywords && (
              <div className="pt-2 flex flex-wrap items-center gap-2 text-xs font-bengali">
                <span className="font-semibold text-slate-700 dark:text-slate-300">
                  নির্ধারিত শব্দসমূহ:
                </span>
                <span className="text-slate-800 dark:text-slate-200">
                  {selectedPrompt.keywords.join(' · ')}
                </span>
              </div>
            )}

            {selectedPrompt.sourceText && (
              <div className="mt-3 p-4 rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 space-y-1">
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400 font-bengali">
                  সংশোধনযোগ্য মূল অনুচ্ছেদ:
                </p>
                <p className="text-sm sm:text-base text-slate-800 dark:text-slate-200 font-bengali leading-relaxed">
                  {selectedPrompt.sourceText}
                </p>
              </div>
            )}

            <p className="text-xs text-slate-500 dark:text-slate-400 font-bengali pt-1">
              নির্দেশিকা: {selectedPrompt.guidance}
            </p>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 font-bengali">
              <label
                htmlFor="writing-test-editor"
                className="inline-flex items-center gap-1.5 font-medium text-slate-700 dark:text-slate-300"
              >
                <FileEdit className="w-3.5 h-3.5" />
                <span>আপনার উত্তর লিখুন</span>
              </label>
              <span className="font-mono tabular-nums">
                {wordCount} শব্দ · {responseText.length} অক্ষর
              </span>
            </div>

            <textarea
              id="writing-test-editor"
              rows={9}
              value={responseText}
              onChange={(e) => {
                if (!timerActive && e.target.value.length > 0) {
                  setTimerActive(true);
                }
                setResponseText(e.target.value);
              }}
              placeholder="এখানে বাংলায় আপনার রচনা বা সংশোধিত উত্তর লিখুন..."
              className={`w-full p-4 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-bengali focus:outline-none focus:ring-2 focus:ring-emerald-600 ${readingClass}`}
            />
          </div>

          {error && (
            <div className="rounded-lg border border-rose-200 dark:border-rose-900/70 bg-rose-50 dark:bg-rose-950/40 p-4 space-y-2">
              <div className="flex items-start gap-2.5 text-sm text-rose-800 dark:text-rose-200 font-bengali">
                <AlertCircle className="w-5 h-5 shrink-0 mt-0.5 text-rose-600 dark:text-rose-400" />
                <p>{error}</p>
              </div>
              <div className="pl-7 flex flex-wrap items-center gap-3 text-xs font-bengali">
                <button
                  type="button"
                  onClick={() => onNavigate('grammar')}
                  className="font-medium text-emerald-700 dark:text-emerald-400 hover:underline"
                >
                  ব্যাকরণ পরীক্ষায় যান
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('vocabulary')}
                  className="font-medium text-emerald-700 dark:text-emerald-400 hover:underline"
                >
                  শব্দভান্ডার পরীক্ষায় যান
                </button>
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <button
              type="button"
              onClick={() => {
                setResponseText('');
                setEvaluationResult(null);
                setError(null);
                setOfflineNote(null);
                setElapsedSeconds(0);
                setTimerActive(false);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap font-bengali"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>নতুন করে লিখুন</span>
            </button>

            <button
              type="button"
              disabled={loading || responseText.trim().length < 10}
              onClick={handleSubmitWriting}
              className="inline-flex items-center gap-2 px-5 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white text-sm font-medium transition-colors whitespace-nowrap font-bengali"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>মূল্যায়ন চলছে...</span>
                </>
              ) : (
                <>
                  <Send className="w-4 h-4" />
                  <span>মূল্যায়নের জন্য জমা দিন</span>
                </>
              )}
            </button>
          </div>
        </section>
      </div>

      {offlineNote && evaluationResult && (
        <div className="rounded-lg border border-amber-200 dark:border-amber-900/60 bg-amber-50 dark:bg-amber-950/30 px-4 py-3 flex items-center gap-2.5 text-xs text-amber-800 dark:text-amber-200 font-bengali">
          <WifiOff className="w-4 h-4 shrink-0" />
          <span>{offlineNote}</span>
        </div>
      )}

      {evaluationResult && (
        <WritingAnalysisResultView
          analysis={evaluationResult.analysis}
          title={`রচনা মূল্যায়ন · ${evaluationResult.promptTitle} (${evaluationResult.wordCount} শব্দ · ${formatDuration(evaluationResult.timeTakenSeconds)})`}
        />
      )}
    </div>
  );
}
