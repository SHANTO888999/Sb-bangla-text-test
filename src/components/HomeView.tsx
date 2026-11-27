import {
  ArrowRight,
  Award,
  BookOpen,
  CheckSquare,
  ChevronRight,
  FileEdit,
  Keyboard,
  Languages,
  Sparkles,
} from 'lucide-react';
import type { NavSection, ProgressHistory } from '../types';
import { computeDashboardMetrics } from '../utils/storage';
import { TYPING_PASSAGES } from '../data/typingPassages';
import { SPELLING_QUESTIONS } from '../data/spellingQuestions';
import { GRAMMAR_QUESTIONS } from '../data/grammarQuestions';
import { VOCABULARY_QUESTIONS } from '../data/vocabularyQuestions';
import { LITERATURE_QUESTIONS } from '../data/literatureQuestions';
import { WRITING_PROMPTS } from '../data/writingPrompts';

interface HomeViewProps {
  history: ProgressHistory;
  onNavigate: (section: NavSection) => void;
}

export function HomeView({ history, onNavigate }: HomeViewProps) {
  const metrics = computeDashboardMetrics(history);

  const sections: Array<{
    id: NavSection;
    title: string;
    subtitle: string;
    meta: string;
    icon: typeof Keyboard;
  }> = [
    {
      id: 'typing',
      title: 'বাংলা টাইপিং টেস্ট',
      subtitle: 'Typing Test',
      meta: `${TYPING_PASSAGES.length}টি পাঠ্য · ১–১০ মিনিট`,
      icon: Keyboard,
    },
    {
      id: 'spelling',
      title: 'বাংলা বানান পরীক্ষা',
      subtitle: 'Spelling',
      meta: `${SPELLING_QUESTIONS.length}টি প্রশ্ন`,
      icon: CheckSquare,
    },
    {
      id: 'grammar',
      title: 'বাংলা ব্যাকরণ',
      subtitle: 'Grammar',
      meta: `${GRAMMAR_QUESTIONS.length}টি প্রশ্ন`,
      icon: Languages,
    },
    {
      id: 'vocabulary',
      title: 'বাংলা শব্দভান্ডার',
      subtitle: 'Vocabulary',
      meta: `${VOCABULARY_QUESTIONS.length}টি প্রশ্ন`,
      icon: BookOpen,
    },
    {
      id: 'literature',
      title: 'সাহিত্য ও ভাষাজ্ঞান',
      subtitle: 'Literature',
      meta: `${LITERATURE_QUESTIONS.length}টি প্রশ্ন`,
      icon: Award,
    },
    {
      id: 'writing-test',
      title: 'বাংলা রচনা ও লেখা',
      subtitle: 'Writing Test',
      meta: `${WRITING_PROMPTS.length}টি বিষয়`,
      icon: FileEdit,
    },
    {
      id: 'writing-analysis',
      title: 'স্মার্ট লেখা বিশ্লেষণ',
      subtitle: 'Writing Analysis',
      meta: 'বানান · ব্যাকরণ · সংশোধন',
      icon: Sparkles,
    },
  ];

  return (
    <div className="space-y-6">
      <section className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 sm:p-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-5">
          <div className="space-y-1.5">
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100 font-bengali">
              বাংলা ভাষা দক্ষতা পরীক্ষা
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400 font-bengali">
              টাইপিং, বানান, ব্যাকরণ, শব্দভান্ডার, সাহিত্য এবং লেখা বিশ্লেষণ
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('typing')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-medium transition-colors whitespace-nowrap"
            >
              <span className="font-bengali">টাইপিং শুরু করুন</span>
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('writing-analysis')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 text-sm font-medium transition-colors whitespace-nowrap"
            >
              <span className="font-bengali">লেখা যাচাই করুন</span>
            </button>
          </div>
        </div>

        {metrics.totalTestsCompleted > 0 && (
          <div className="mt-6 pt-5 border-t border-slate-100 dark:border-slate-800 grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400 font-bengali">গড় স্কোর</p>
              <p className="mt-0.5 text-lg font-semibold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                {metrics.overallScore !== null ? `${metrics.overallScore}%` : '—'}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400 font-bengali">সর্বোচ্চ গতি</p>
              <p className="mt-0.5 text-lg font-semibold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                {metrics.bestWpm !== null ? `${metrics.bestWpm} WPM` : '—'}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400 font-bengali">সম্পন্ন পরীক্ষা</p>
              <p className="mt-0.5 text-lg font-semibold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                {metrics.totalTestsCompleted}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400 font-bengali">অনুশীলন ধারা</p>
              <p className="mt-0.5 text-lg font-semibold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                {metrics.streakDays} দিন
              </p>
            </div>
          </div>
        )}
      </section>

      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
        {sections.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate(item.id)}
              className="group text-left rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 hover:border-emerald-600/60 dark:hover:border-emerald-500/60 transition-colors flex items-center justify-between gap-4"
            >
              <div className="flex items-start gap-3.5 min-w-0">
                <div className="p-2.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-emerald-700 dark:text-emerald-400 shrink-0">
                  <Icon className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100 font-bengali truncate">
                    {item.title}
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 font-bengali truncate">
                    {item.subtitle} · {item.meta}
                  </p>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-emerald-700 dark:group-hover:text-emerald-400 shrink-0 transition-colors" />
            </button>
          );
        })}
      </section>
    </div>
  );
}
