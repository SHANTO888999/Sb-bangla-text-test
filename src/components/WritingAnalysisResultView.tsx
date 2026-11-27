import { useMemo, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  Info,
  Repeat,
} from 'lucide-react';
import type { WritingAnalysisResult, WritingIssue } from '../types';

interface WritingAnalysisResultViewProps {
  analysis: WritingAnalysisResult;
  title?: string;
  compactSubScores?: boolean;
}

const ISSUE_CATEGORY_LABELS: Record<WritingIssue['category'], string> = {
  spelling: 'বানান ভুল',
  grammar: 'ব্যাকরণগত ভুল',
  structure: 'বাক্য গঠন',
  repetition: 'শব্দের পুনরাবৃত্তি',
  punctuation: 'বিরামচিহ্ন',
  naturalness: 'স্বাভাবিকতা',
  clarity: 'স্পষ্টতা',
  vocabulary: 'শব্দভান্ডার',
};

function renderHighlightedOriginal(text: string, issues: WritingIssue[]) {
  const uniqueTargets = Array.from(
    new Set(issues.map((i) => i.original.trim()).filter((t) => t.length >= 2))
  );

  if (uniqueTargets.length === 0) {
    return <span>{text}</span>;
  }

  // Build non-overlapping match intervals safely without dangerouslySetInnerHTML
  const intervals: Array<{ start: number; end: number; certainty: WritingIssue['certainty'] }> = [];

  for (const issue of issues) {
    const target = issue.original.trim();
    if (target.length < 2) continue;
    let searchFrom = 0;
    while (searchFrom < text.length) {
      const idx = text.indexOf(target, searchFrom);
      if (idx === -1) break;
      const end = idx + target.length;
      const overlaps = intervals.some(
        (iv) => !(end <= iv.start || idx >= iv.end)
      );
      if (!overlaps) {
        intervals.push({ start: idx, end, certainty: issue.certainty });
      }
      searchFrom = end;
    }
  }

  intervals.sort((a, b) => a.start - b.start);

  if (intervals.length === 0) {
    return <span>{text}</span>;
  }

  const nodes: Array<{ key: string; content: string; highlight?: WritingIssue['certainty'] }> = [];
  let cursor = 0;

  intervals.forEach((iv, i) => {
    if (iv.start > cursor) {
      nodes.push({
        key: `plain-${i}`,
        content: text.slice(cursor, iv.start),
      });
    }
    nodes.push({
      key: `hl-${i}`,
      content: text.slice(iv.start, iv.end),
      highlight: iv.certainty,
    });
    cursor = iv.end;
  });

  if (cursor < text.length) {
    nodes.push({
      key: 'tail',
      content: text.slice(cursor),
    });
  }

  return (
    <>
      {nodes.map((node) =>
        node.highlight ? (
          <mark
            key={node.key}
            className={`px-1 py-0.5 rounded-xs ${
              node.highlight === 'definite'
                ? 'bg-rose-100 text-rose-900 dark:bg-rose-950/80 dark:text-rose-200 underline decoration-rose-500'
                : 'bg-amber-100 text-amber-900 dark:bg-amber-950/70 dark:text-amber-200 underline decoration-amber-500 decoration-dotted'
            }`}
          >
            {node.content}
          </mark>
        ) : (
          <span key={node.key}>{node.content}</span>
        )
      )}
    </>
  );
}

export function WritingAnalysisResultView({
  analysis,
  title = 'বাংলা লেখা বিশ্লেষণের ফলাফল',
}: WritingAnalysisResultViewProps) {
  const [copied, setCopied] = useState(false);

  const subScoreItems = useMemo(
    () => [
      { key: 'spelling', label: 'বানান', score: analysis.subScores.spelling },
      { key: 'grammar', label: 'ব্যাকরণ', score: analysis.subScores.grammar },
      { key: 'sentenceStructure', label: 'বাক্য গঠন', score: analysis.subScores.sentenceStructure },
      { key: 'vocabulary', label: 'শব্দভান্ডার', score: analysis.subScores.vocabulary },
      { key: 'punctuation', label: 'বিরামচিহ্ন', score: analysis.subScores.punctuation },
      { key: 'naturalness', label: 'স্বাভাবিকতা', score: analysis.subScores.naturalness },
      { key: 'clarity', label: 'স্পষ্টতা', score: analysis.subScores.clarity },
    ],
    [analysis.subScores]
  );

  const handleCopyCorrected = async () => {
    try {
      await navigator.clipboard.writeText(analysis.correctedText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  return (
    <div className="space-y-6">
      {/* Overall Score & Sub-scores */}
      <section className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-5">
          <div className="space-y-1">
            <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400 font-bengali">
              {title}
            </p>
            <h2 className="text-2xl font-bold text-slate-900 dark:text-slate-100 font-bengali">
              সামগ্রিক মান: <span className="font-mono tabular-nums">{analysis.overallScore}/100</span> · {analysis.skillLevel}
            </h2>
            {analysis.summary && (
              <p className="text-sm text-slate-600 dark:text-slate-300 font-bengali max-w-3xl leading-relaxed">
                {analysis.summary}
              </p>
            )}
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
          {subScoreItems.map((item) => (
            <div
              key={item.key}
              className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-800/60 space-y-1.5"
            >
              <p className="text-xs text-slate-500 dark:text-slate-400 font-bengali">
                {item.label}
              </p>
              <p className="text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                {item.score}%
              </p>
              <div className="h-1 w-full rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                <div
                  className="h-full bg-emerald-600"
                  style={{ width: `${item.score}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Side-by-Side Original vs Corrected Text */}
      <section className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100 font-bengali">
            মূল লেখা ও সংশোধিত পাঠ্যের তুলনা
          </h3>
          <div className="flex items-center gap-4 text-xs text-slate-500 dark:text-slate-400 font-bengali">
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block w-2.5 h-2.5 rounded-xs bg-rose-200 dark:bg-rose-900 border border-rose-500" />
              <span>নিশ্চিত ত্রুটি</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block w-2.5 h-2.5 rounded-xs bg-amber-200 dark:bg-amber-900 border border-amber-500" />
              <span>প্রসঙ্গভিত্তিক পরামর্শ</span>
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="p-4 rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 space-y-2">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400 font-bengali">
              মূল লেখা (চিহ্নিত অংশসহ)
            </p>
            <div className="text-sm sm:text-base text-slate-800 dark:text-slate-200 font-bengali leading-relaxed whitespace-pre-wrap">
              {renderHighlightedOriginal(analysis.originalText, analysis.issues)}
            </div>
          </div>

          <div className="p-4 rounded-lg bg-emerald-50/40 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-900/60 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-medium text-emerald-800 dark:text-emerald-300 font-bengali">
                প্রস্তাবিত সংশোধিত পাঠ্য
              </p>
              <button
                type="button"
                onClick={handleCopyCorrected}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs font-medium text-emerald-800 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 transition-colors whitespace-nowrap font-bengali"
              >
                {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? 'কপি হয়েছে' : 'কপি করুন'}</span>
              </button>
            </div>
            <div className="text-sm sm:text-base text-slate-900 dark:text-slate-100 font-bengali leading-relaxed whitespace-pre-wrap">
              {analysis.correctedText}
            </div>
          </div>
        </div>
      </section>

      {/* Issues & Suggestions + Word Repetitions & Strengths */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <section className="lg:col-span-8 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-4">
          <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100 font-bengali">
            শনাক্তকৃত ভুল ও সংশোধন পরামর্শ ({analysis.issues.length})
          </h3>

          {analysis.issues.length === 0 ? (
            <div className="py-6 flex items-center gap-2.5 text-sm text-emerald-700 dark:text-emerald-400 font-bengali">
              <CheckCircle2 className="w-5 h-5 shrink-0" />
              <span>উল্লেখযোগ্য কোনো বানান বা ব্যাকরণগত ত্রুটি পাওয়া যায়নি।</span>
            </div>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {analysis.issues.map((issue, idx) => {
                const isDefinite = issue.certainty === 'definite';
                return (
                  <div key={`${issue.original}-${idx}`} className="py-4 first:pt-1 last:pb-1 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bengali">
                      <span className="font-medium text-slate-500 dark:text-slate-400">
                        {ISSUE_CATEGORY_LABELS[issue.category] ?? issue.category}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 font-medium ${
                          isDefinite
                            ? 'text-rose-600 dark:text-rose-400'
                            : 'text-amber-700 dark:text-amber-400'
                        }`}
                      >
                        {isDefinite ? (
                          <>
                            <AlertCircle className="w-3.5 h-3.5" />
                            <span>নিশ্চিত ভুল</span>
                          </>
                        ) : (
                          <>
                            <Info className="w-3.5 h-3.5" />
                            <span>প্রসঙ্গভিত্তিক পরামর্শ</span>
                          </>
                        )}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 text-sm font-bengali">
                      <span className="line-through text-rose-700 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/50 px-2 py-0.5 rounded">
                        {issue.original}
                      </span>
                      <span className="text-slate-400">→</span>
                      <span className="font-medium text-emerald-800 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/50 px-2 py-0.5 rounded">
                        {issue.suggestion}
                      </span>
                    </div>

                    <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 font-bengali leading-relaxed">
                      {issue.explanation}
                    </p>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <aside className="lg:col-span-4 space-y-5">
          {/* Word Repetitions */}
          <section className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-3">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 font-bengali flex items-center gap-2">
              <Repeat className="w-4 h-4 text-slate-500" />
              <span>শব্দের পুনরাবৃত্তি</span>
            </h3>
            {analysis.wordRepetitions.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 font-bengali">
                অপ্রয়োজনীয় শব্দের পুনরাবৃত্তি চোখে পড়েনি।
              </p>
            ) : (
              <ul className="space-y-2.5 divide-y divide-slate-100 dark:divide-slate-800">
                {analysis.wordRepetitions.map((rep, i) => (
                  <li key={`${rep.word}-${i}`} className="pt-2.5 first:pt-0 space-y-0.5">
                    <div className="flex items-center justify-between text-xs font-bengali">
                      <span className="font-semibold text-slate-900 dark:text-slate-100">
                        {rep.word}
                      </span>
                      <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
                        {rep.count} বার
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-300 font-bengali">
                      {rep.note}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Strengths */}
          {analysis.strengths.length > 0 && (
            <section className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-3">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 font-bengali">
                লেখার ইতিবাচক দিক
              </h3>
              <ul className="space-y-2">
                {analysis.strengths.map((str, i) => (
                  <li
                    key={i}
                    className="flex items-start gap-2 text-xs sm:text-sm text-slate-600 dark:text-slate-300 font-bengali"
                  >
                    <CheckCircle2 className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0 mt-0.5" />
                    <span>{str}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </aside>
      </div>
    </div>
  );
}
