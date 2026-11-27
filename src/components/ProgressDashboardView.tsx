import { useMemo, useState } from 'react';
import {
  ArrowRight,
  Award,
  Flame,
  Keyboard,
  Trash2,
  TrendingUp,
} from 'lucide-react';
import type { NavSection, ProgressHistory } from '../types';
import { computeDashboardMetrics } from '../utils/storage';
import { CATEGORY_META, formatDateBn, formatDuration } from '../utils/testHelpers';

interface ProgressDashboardViewProps {
  history: ProgressHistory;
  onClearHistory: () => void;
  onNavigate: (section: NavSection) => void;
}

type HistoryFilter =
  | 'all'
  | 'typing'
  | 'spelling'
  | 'grammar'
  | 'vocabulary'
  | 'literature'
  | 'writing';

interface UnifiedHistoryRow {
  id: string;
  timestamp: string;
  categoryKey: Exclude<HistoryFilter, 'all'>;
  categoryLabel: string;
  title: string;
  primaryMetric: string;
  secondaryMetric: string;
  durationLabel: string;
  scoreNumeric: number;
}

function SimpleTrendChart({
  points,
  unit,
  emptyMessage,
  strokeColor,
}: {
  points: Array<{ label: string; value: number }>;
  unit: string;
  emptyMessage: string;
  strokeColor: string;
}) {
  if (points.length === 0) {
    return (
      <div className="h-44 flex items-center justify-center rounded-lg bg-slate-50 dark:bg-slate-950/50 border border-dashed border-slate-200 dark:border-slate-800 px-4">
        <p className="text-xs text-slate-500 dark:text-slate-400 font-bengali text-center">
          {emptyMessage}
        </p>
      </div>
    );
  }

  const width = 520;
  const height = 160;
  const padX = 28;
  const padY = 20;
  const innerW = width - padX * 2;
  const innerH = height - padY * 2;

  const maxVal = Math.max(100, ...points.map((p) => p.value));
  const minVal = 0;

  const coords = points.map((p, idx) => {
    const x =
      points.length === 1
        ? padX + innerW / 2
        : padX + (idx / (points.length - 1)) * innerW;
    const ratio = (p.value - minVal) / (maxVal - minVal || 1);
    const y = padY + innerH - ratio * innerH;
    return { x, y, ...p };
  });

  const pathD = coords
    .map((c, idx) => `${idx === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
    .join(' ');

  return (
    <div className="w-full overflow-x-auto">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-44 min-w-[320px]"
        role="img"
        aria-label="Improvement trend chart"
      >
        {/* Horizontal grid lines */}
        {[0, 0.25, 0.5, 0.75, 1].map((t) => {
          const y = padY + innerH * (1 - t);
          const val = Math.round(maxVal * t);
          return (
            <g key={t}>
              <line
                x1={padX}
                y1={y}
                x2={width - padX}
                y2={y}
                className="stroke-slate-200 dark:stroke-slate-800"
                strokeWidth="1"
              />
              <text
                x={4}
                y={y + 3}
                className="fill-slate-400 dark:fill-slate-500 text-[9px] font-mono"
              >
                {val}
              </text>
            </g>
          );
        })}

        {coords.length > 1 && (
          <path
            d={pathD}
            fill="none"
            stroke={strokeColor}
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}

        {coords.map((c, i) => (
          <g key={i}>
            <circle cx={c.x} cy={c.y} r="4" fill={strokeColor} />
            <text
              x={c.x}
              y={c.y - 8}
              textAnchor="middle"
              className="fill-slate-700 dark:fill-slate-200 text-[10px] font-mono font-semibold"
            >
              {c.value}
              {unit}
            </text>
          </g>
        ))}
      </svg>
    </div>
  );
}

export function ProgressDashboardView({
  history,
  onClearHistory,
  onNavigate,
}: ProgressDashboardViewProps) {
  const [filter, setFilter] = useState<HistoryFilter>('all');
  const [confirmClear, setConfirmClear] = useState(false);

  const metrics = useMemo(() => computeDashboardMetrics(history), [history]);

  const unifiedRows = useMemo<UnifiedHistoryRow[]>(() => {
    const rows: UnifiedHistoryRow[] = [
      ...history.typing.map((t) => ({
        id: t.id,
        timestamp: t.timestamp,
        categoryKey: 'typing' as const,
        categoryLabel: 'বাংলা টাইপিং',
        title: t.passageTitle,
        primaryMetric: `${t.wpm} WPM · ${t.cpm} CPM`,
        secondaryMetric: `নির্ভুলতা ${t.accuracyPercentage}%`,
        durationLabel: formatDuration(t.timeTakenSeconds),
        scoreNumeric: t.wpm,
      })),
      ...history.quizzes.map((q) => ({
        id: q.id,
        timestamp: q.timestamp,
        categoryKey: q.category,
        categoryLabel: CATEGORY_META[q.category].titleBn,
        title: `${q.correctCount}/${q.totalQuestions} সঠিক (${q.skillLevel})`,
        primaryMetric: `${q.scorePercentage}%`,
        secondaryMetric: `নির্ভুলতা ${q.accuracyPercentage}%`,
        durationLabel: formatDuration(q.timeTakenSeconds),
        scoreNumeric: q.scorePercentage,
      })),
      ...history.writingTests.map((w) => ({
        id: w.id,
        timestamp: w.timestamp,
        categoryKey: 'writing' as const,
        categoryLabel: 'বাংলা রচনা ও লেখা',
        title: w.promptTitle,
        primaryMetric: `${w.analysis.overallScore}%`,
        secondaryMetric: `${w.wordCount} শব্দ · ${w.analysis.skillLevel}`,
        durationLabel: formatDuration(w.timeTakenSeconds),
        scoreNumeric: w.analysis.overallScore,
      })),
    ];

    return rows.sort(
      (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
    );
  }, [history]);

  const filteredRows = useMemo(() => {
    if (filter === 'all') return unifiedRows;
    return unifiedRows.filter((r) => r.categoryKey === filter);
  }, [unifiedRows, filter]);

  const knowledgeTrendPoints = useMemo(() => {
    const combined = [
      ...history.quizzes.map((q) => ({
        ts: q.timestamp,
        value: q.scorePercentage,
        label: CATEGORY_META[q.category].titleBn,
      })),
      ...history.writingTests.map((w) => ({
        ts: w.timestamp,
        value: w.analysis.overallScore,
        label: 'রচনা',
      })),
    ]
      .sort((a, b) => new Date(a.ts).getTime() - new Date(b.ts).getTime())
      .slice(-10);

    return combined.map((c, idx) => ({
      label: `#${idx + 1}`,
      value: c.value,
    }));
  }, [history.quizzes, history.writingTests]);

  const typingTrendPoints = useMemo(() => {
    return [...history.typing]
      .sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime())
      .slice(-10)
      .map((t, idx) => ({
        label: `#${idx + 1}`,
        value: t.wpm,
      }));
  }, [history.typing]);

  const hasAnyData =
    metrics.totalTestsCompleted > 0 || history.analysisCount > 0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <section className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-slate-100 font-bengali">
          আমার অগ্রগতি
        </h1>

        {hasAnyData && (
          <div>
            {!confirmClear ? (
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors whitespace-nowrap font-bengali"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>ইতিহাস মুছুন</span>
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onClearHistory();
                    setConfirmClear(false);
                  }}
                  className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-medium font-bengali whitespace-nowrap"
                >
                  নিশ্চিত মুছুন
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClear(false)}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-600 dark:text-slate-300 font-bengali"
                >
                  বাতিল
                </button>
              </div>
            )}
          </div>
        )}
      </section>

      {/* Top KPI Grid */}
      <section className="grid grid-cols-2 lg:grid-cols-5 gap-3 sm:gap-4">
        <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 sm:p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400 font-bengali">সার্বিক বাংলা স্কোর</p>
          <p className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
            {metrics.overallScore !== null ? `${metrics.overallScore}%` : '—'}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 font-bengali">
            গড় নির্ভুলতা: {metrics.avgAccuracy !== null ? `${metrics.avgAccuracy}%` : '—'}
          </p>
        </div>

        <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 sm:p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400 font-bengali flex items-center gap-1.5">
            <Keyboard className="w-3.5 h-3.5" />
            <span>সর্বোচ্চ টাইপিং গতি</span>
          </p>
          <p className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
            {metrics.bestWpm !== null ? `${metrics.bestWpm} WPM` : '—'}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 font-bengali">
            মোট টাইপিং: {history.typing.length}টি
          </p>
        </div>

        <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 sm:p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400 font-bengali flex items-center gap-1.5">
            <Award className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
            <span>সবচেয়ে শক্তিশালী দিক</span>
          </p>
          <p className="mt-1.5 text-base font-bold text-slate-900 dark:text-slate-100 font-bengali truncate">
            {metrics.strongestSkill ? metrics.strongestSkill.labelBn : '—'}
          </p>
          <p className="mt-1 text-xs font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
            {metrics.strongestSkill ? `${metrics.strongestSkill.score}%` : 'পরীক্ষা প্রয়োজন'}
          </p>
        </div>

        <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 sm:p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400 font-bengali flex items-center gap-1.5">
            <TrendingUp className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
            <span>উন্নতির সুযোগ</span>
          </p>
          <p className="mt-1.5 text-base font-bold text-slate-900 dark:text-slate-100 font-bengali truncate">
            {metrics.weakestSkill ? metrics.weakestSkill.labelBn : '—'}
          </p>
          <p className="mt-1 text-xs font-mono tabular-nums text-amber-700 dark:text-amber-400">
            {metrics.weakestSkill ? `${metrics.weakestSkill.score}%` : 'পরীক্ষা প্রয়োজন'}
          </p>
        </div>

        <div className="col-span-2 lg:col-span-1 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 sm:p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400 font-bengali flex items-center gap-1.5">
            <Flame className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
            <span>দৈনিক অনুশীলন</span>
          </p>
          <p className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
            আজ {metrics.todayCount}টি
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 font-bengali">
            ধারাবাহিকতা: {metrics.streakDays} দিন · বিশ্লেষণ: {history.analysisCount}টি
          </p>
        </div>
      </section>

      {!hasAnyData ? (
        <section className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-8 sm:p-10 text-center space-y-4">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100 font-bengali">
            এখনো কোনো পরীক্ষার রেকর্ড জমা হয়নি
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-300 font-bengali max-w-lg mx-auto">
            যেকোনো একটি পরীক্ষা (টাইপিং, বানান, ব্যাকরণ, শব্দভান্ডার, সাহিত্য বা রচনা) সম্পন্ন করলেই আপনার স্কোর, দক্ষতার স্তর ও উন্নতির গ্রাফ এখানে স্বয়ংক্রিয়ভাবে প্রদর্শিত হবে।
          </p>
          <div className="pt-2 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={() => onNavigate('typing')}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-medium font-bengali whitespace-nowrap"
            >
              <span>টাইপিং টেস্ট শুরু করুন</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('spelling')}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium font-bengali whitespace-nowrap"
            >
              <span>বানান পরীক্ষা দিন</span>
            </button>
          </div>
        </section>
      ) : (
        <>
          {/* Skill Breakdown & Improvement Charts */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <section className="lg:col-span-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-4">
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100 font-bengali">
                বিভাগভিত্তিক দক্ষতার অগ্রগতি
              </h2>
              <div className="space-y-4">
                {metrics.skillBreakdown.map((skill) => (
                  <div key={skill.key} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs font-bengali">
                      <span className="font-medium text-slate-800 dark:text-slate-200">
                        {skill.labelBn}
                      </span>
                      <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
                        {skill.score !== null
                          ? `${skill.score}% (${skill.attempts} বার)`
                          : 'এখনো পরীক্ষা হয়নি'}
                      </span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full bg-emerald-600 transition-all duration-300"
                        style={{ width: `${skill.score ?? 0}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </section>

            <section className="lg:col-span-7 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-6">
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100 font-bengali">
                    স্কোর উন্নতির ধারা (সাম্প্রতিক ১০টি পরীক্ষা)
                  </h2>
                  <span className="text-xs text-slate-400 font-bengali">শতাংশ (%)</span>
                </div>
                <SimpleTrendChart
                  points={knowledgeTrendPoints}
                  unit="%"
                  strokeColor="#059669"
                  emptyMessage="বানান, ব্যাকরণ, শব্দভান্ডার, সাহিত্য বা রচনা পরীক্ষা দিলে এখানে গ্রাফ দেখা যাবে।"
                />
              </div>

              <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-2">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100 font-bengali">
                    টাইপিং গতির অগ্রগতি (WPM)
                  </h2>
                  <span className="text-xs text-slate-400 font-bengali">শব্দ / মিনিট</span>
                </div>
                <SimpleTrendChart
                  points={typingTrendPoints}
                  unit=""
                  strokeColor="#0284c7"
                  emptyMessage="বাংলা টাইপিং টেস্ট দিলে আপনার গতির উন্নতি এখানে প্রদর্শিত হবে।"
                />
              </div>
            </section>
          </div>

          {/* Test History Table */}
          <section className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100 font-bengali">
                সাম্প্রতিক পরীক্ষার ইতিহাস ({filteredRows.length})
              </h2>

              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    { id: 'all', label: 'সবগুলো' },
                    { id: 'typing', label: 'টাইপিং' },
                    { id: 'spelling', label: 'বানান' },
                    { id: 'grammar', label: 'ব্যাকরণ' },
                    { id: 'vocabulary', label: 'শব্দভান্ডার' },
                    { id: 'literature', label: 'সাহিত্য' },
                    { id: 'writing', label: 'রচনা' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setFilter(tab.id)}
                    className={`px-3 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap font-bengali ${
                      filter === tab.id
                        ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {filteredRows.length === 0 ? (
              <p className="py-8 text-center text-sm text-slate-500 dark:text-slate-400 font-bengali">
                এই বিভাগে এখনো কোনো পরীক্ষার রেকর্ড নেই।
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 font-bengali">
                      <th className="py-2.5 pr-4 font-medium">তারিখ ও সময়</th>
                      <th className="py-2.5 pr-4 font-medium">বিভাগ</th>
                      <th className="py-2.5 pr-4 font-medium">বিবরণ</th>
                      <th className="py-2.5 pr-4 font-medium text-right">ফলাফল</th>
                      <th className="py-2.5 pr-4 font-medium text-right">নির্ভুলতা / তথ্য</th>
                      <th className="py-2.5 font-medium text-right">সময়</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                    {filteredRows.map((row) => (
                      <tr
                        key={row.id}
                        className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                      >
                        <td className="py-3 pr-4 text-xs text-slate-500 dark:text-slate-400 font-bengali whitespace-nowrap">
                          {formatDateBn(row.timestamp)}
                        </td>
                        <td className="py-3 pr-4 font-medium text-slate-800 dark:text-slate-200 font-bengali whitespace-nowrap">
                          {row.categoryLabel}
                        </td>
                        <td className="py-3 pr-4 text-slate-600 dark:text-slate-300 font-bengali max-w-xs truncate">
                          {row.title}
                        </td>
                        <td className="py-3 pr-4 text-right font-mono tabular-nums font-semibold text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
                          {row.primaryMetric}
                        </td>
                        <td className="py-3 pr-4 text-right text-xs text-slate-600 dark:text-slate-300 font-bengali whitespace-nowrap">
                          {row.secondaryMetric}
                        </td>
                        <td className="py-3 text-right font-mono tabular-nums text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
                          {row.durationLabel}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
