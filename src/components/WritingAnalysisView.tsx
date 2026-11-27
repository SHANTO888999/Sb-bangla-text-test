import { useMemo, useState } from 'react';
import { AlertCircle, Loader2, RotateCcw, Sparkles, WifiOff } from 'lucide-react';
import type { NavSection, UserSettings, WritingAnalysisResult } from '../types';
import { WritingAnalysisResultView } from './WritingAnalysisResultView';
import { getReadingSizeClass } from '../utils/testHelpers';
import { analyzeBengaliOffline } from '../utils/offlineBengaliAnalyzer';

interface WritingAnalysisViewProps {
  settings: UserSettings;
  onRecordAnalysis: () => void;
  onNavigate: (section: NavSection) => void;
}

const SAMPLE_TEXTS = [
  {
    label: 'নমুনা ১ (ত্রুটিযুক্ত অনুচ্ছেদ)',
    text: 'গতকালকে আমি আমার সকল বন্ধুগণদের সহিত বইমেলায় গিয়াছিলাম. সেখানে অনেক ভীড় ছিল এবং ভীড়ের কারনে হাঁটা যাচ্ছিল না। মেলায় অনেক পুরষ্কার পাওয়া বই দেখতে পেলাম এবং বই কিনলাম। তবে আমার মতে বইমেলা আমাদের জন্য খুব ভালো একটা জায়গা কারন বই পড়লে মন ভালো হয় এবং জ্ঞান বৃদ্ধি হয়।',
  },
  {
    label: 'নমুনা ২ (সাধু-চলিত মিশ্রণ)',
    text: 'বাংলা ভাষা আমাদের প্রানের ভাষা। ১৯৫২ সালে ভাষার জন্য শহিদরা জীবন দিয়াছেন। তাহাদের ত্যাগ আমরা কখনো ভুলব না। প্রতি বছর একুশে ফেব্রুয়ারী আসলে আমরা প্রভাতফেরিতে অংশগ্রহণ করি এবং শহিদ মিনারে পুষ্পাঞ্জলী অর্পণ করিয়া থাকি।',
  },
  {
    label: 'নমুনা ৩ (প্রমিত গদ্য)',
    text: 'সুস্থ সমাজ গঠনে নিয়মিত পাঠাভ্যাস ও যুক্তিবাদী চিন্তাধারার ভূমিকা অপরিসীম। একটি ভালো বই কেবল তথ্য সরবরাহ করে না, বরং পাঠকের দৃষ্টিভঙ্গিকেও প্রসারিত করে। তাই শিক্ষাপ্রতিষ্ঠানের পাশাপাশি পারিবারিক পরিসরেও বই পড়ার সংস্কৃতি গড়ে তোলা প্রয়োজন।',
  },
];

export function WritingAnalysisView({
  settings,
  onRecordAnalysis,
  onNavigate,
}: WritingAnalysisViewProps) {
  const [text, setText] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [offlineNote, setOfflineNote] = useState<string | null>(null);
  const [analysis, setAnalysis] = useState<WritingAnalysisResult | null>(null);

  const wordCount = useMemo(() => {
    const trimmed = text.trim();
    if (!trimmed) return 0;
    return trimmed.split(/\s+/).length;
  }, [text]);

  const readingClass = getReadingSizeClass(settings.readingTextSize);

  const runOfflineFallback = (trimmed: string, reason: string) => {
    const localResult = analyzeBengaliOffline(trimmed);
    setAnalysis(localResult);
    setOfflineNote(reason);
    setError(null);
    onRecordAnalysis();
  };

  const handleAnalyze = async () => {
    const trimmed = text.trim();
    if (trimmed.length < 5) {
      setError('বিশ্লেষণের জন্য অনুগ্রহ করে অন্তত ৫ অক্ষরের বাংলা লেখা দিন।');
      return;
    }

    setLoading(true);
    setError(null);
    setOfflineNote(null);

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      runOfflineFallback(
        trimmed,
        'অফলাইন নিয়মভিত্তিক বিশ্লেষণ দেখানো হচ্ছে। অনলাইনে যুক্ত থাকলে আরও গভীর AI বিশ্লেষণ পাবেন।'
      );
      setLoading(false);
      return;
    }

    try {
      const response = await fetch('/api/analyze-writing', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: trimmed }),
      });

      const contentType = response.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        runOfflineFallback(
          trimmed,
          'তাৎক্ষণিক নিয়মভিত্তিক বাংলা বানান ও ব্যাকরণ বিশ্লেষণ দেখানো হচ্ছে।'
        );
        return;
      }

      const data = (await response.json()) as WritingAnalysisResult & {
        error?: string;
        code?: string;
      };

      if (!response.ok) {
        if (data.code === 'AI_NOT_CONFIGURED' || data.code === 'AI_UNAVAILABLE' || response.status >= 500 || response.status === 404) {
          runOfflineFallback(
            trimmed,
            'নিয়মভিত্তিক বাংলা বানান, সাধু-চলিত ও বিরামচিহ্ন বিশ্লেষণ দেখানো হচ্ছে।'
          );
          return;
        }
        setError(
          data.error ??
            'AI লেখা বিশ্লেষণ এই মুহূর্তে পাওয়া যাচ্ছে না। আপনি অন্য পরীক্ষা বিভাগগুলোতে অনুশীলন চালিয়ে যেতে পারেন।'
        );
        return;
      }

      setAnalysis(data);
      onRecordAnalysis();
    } catch {
      runOfflineFallback(
        trimmed,
        'সার্ভারের সাথে সংযোগ না থাকায় অফলাইন নিয়মভিত্তিক বিশ্লেষণ দেখানো হচ্ছে।'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <section className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-4">
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-slate-100 font-bengali">
            লেখা বিশ্লেষণ
          </h1>
          <div className="flex flex-wrap items-center gap-1.5">
            {SAMPLE_TEXTS.map((sample) => (
              <button
                key={sample.label}
                type="button"
                onClick={() => {
                  setText(sample.text);
                  setError(null);
                }}
                className="px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap font-bengali"
              >
                {sample.label}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 font-bengali">
            <label htmlFor="smart-analysis-textarea">বাংলা লেখা</label>
            <span className="font-mono tabular-nums">
              {wordCount} শব্দ · {text.length} অক্ষর
            </span>
          </div>

          <textarea
            id="smart-analysis-textarea"
            rows={7}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="এখানে বাংলা লেখা পেস্ট করুন বা লিখুন..."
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
                onClick={() => onNavigate('spelling')}
                className="font-medium text-emerald-700 dark:text-emerald-400 hover:underline"
              >
                বানান পরীক্ষা
              </button>
              <button
                type="button"
                onClick={() => onNavigate('grammar')}
                className="font-medium text-emerald-700 dark:text-emerald-400 hover:underline"
              >
                ব্যাকরণ পরীক্ষা
              </button>
              <button
                type="button"
                onClick={() => onNavigate('typing')}
                className="font-medium text-emerald-700 dark:text-emerald-400 hover:underline"
              >
                টাইপিং টেস্ট
              </button>
            </div>
          </div>
        )}

        <div className="flex items-center justify-end gap-2">
          {text.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setText('');
                setAnalysis(null);
                setError(null);
                setOfflineNote(null);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap font-bengali"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>মুছুন</span>
            </button>
          )}

          <button
            type="button"
            disabled={loading || text.trim().length < 5}
            onClick={handleAnalyze}
            className="inline-flex items-center gap-2 px-5 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white text-sm font-medium transition-colors whitespace-nowrap font-bengali"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>বিশ্লেষণ চলছে...</span>
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" />
                <span>বিশ্লেষণ করুন</span>
              </>
            )}
          </button>
        </div>
      </section>

      {offlineNote && analysis && (
        <div className="rounded-lg border border-amber-200 dark:border-amber-900/60 bg-amber-50 dark:bg-amber-950/30 px-4 py-3 flex items-center gap-2.5 text-xs text-amber-800 dark:text-amber-200 font-bengali">
          <WifiOff className="w-4 h-4 shrink-0" />
          <span>{offlineNote}</span>
        </div>
      )}

      {analysis && <WritingAnalysisResultView analysis={analysis} />}
    </div>
  );
}
